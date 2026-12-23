import 'server-only';
import { and, desc, eq, exists, isNotNull, isNull, lt, not, sql } from 'drizzle-orm';
import { z } from 'zod';
import { CONNECT_RULES } from '@/config/business-rules';
import { CONNECT_SCOPES, FOUNDER_SCOPE, hostOf, MCP_PATH, sameAddress, type AssistantHost, type ConnectScope } from '@/config/connect';
import { pkceMatches, validPkceValue } from '@/server/auth/mobile';
import type { Database, Executor } from '@/server/db/client';
import { connectClients, connectGrants, connectTokens, users } from '@/server/db/schema';
import { errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { isFounder } from '@/server/domains/film-studio/access';
import { generateToken, sha256 } from '@/server/security/crypto';
import { siteUrl } from '@/server/seo';

/**
 * How Claude and ChatGPT are let in (docs/CONNECT.md): OAuth 2.1 as the Model
 * Context Protocol asks for it. The member signs in on Yavaya as always and
 * says yes on a page of ours; the assistant never sees a password, and what it
 * is given opens the connector and nothing else.
 */
export const issuer = () => siteUrl();
export const resource = () => `${siteUrl()}${MCP_PATH}`;
export const ACCESS_START = 'yva_';
const REFRESH_START = 'yvr_';
const MS = 1000;
const MINUTE = 60 * MS;
const DAY = 24 * 60 * MINUTE;

/** An answer in OAuth's own words, for a program. */
export class OAuthError extends Error {
  constructor(readonly error: 'invalid_request' | 'invalid_grant' | 'invalid_client' | 'unsupported_grant_type' | 'invalid_target' | 'invalid_redirect_uri' | 'invalid_client_metadata', readonly description: string) {
    super(description);
    this.name = 'OAuthError';
  }
}

const NAME_MAX = 80;
const URI_MAX = 500;
const introduction = z.object({ redirect_uris: z.array(z.string().max(URI_MAX)).min(1).max(10), client_name: z.string().optional() });

/** An assistant introduces itself. It gets a name to use here and no secret: it proves itself each time with PKCE. */
export async function registerClient(executor: Executor, raw: unknown): Promise<{ id: string; name: string; redirectUris: string[]; createdAt: Date }> {
  const said = introduction.safeParse(raw);
  if (!said.success) throw new OAuthError('invalid_client_metadata', 'redirect_uris is required');
  if (!said.data.redirect_uris.every(hostOf)) throw new OAuthError('invalid_redirect_uri', 'Only Claude, ChatGPT and programs on the member\'s own computer sign in this way. Any other program can use an API key.');
  const [client] = await executor
    .insert(connectClients)
    .values({ id: `yvc_${generateToken(18)}`, name: said.data.client_name?.trim().slice(0, NAME_MAX) || 'MCP client', redirectUris: said.data.redirect_uris })
    .returning();
  return client!;
}

/** What an assistant asks for, checked. It travels sealed while the member signs in. */
export type Asked = { clientId: string; redirectUri: string; challenge: string; state: string; scopes: ConnectScope[]; host: AssistantHost };
const STATE_MAX = 1000;

const wanted = (scope: string | null): ConnectScope[] => {
  const named = (scope ?? '').split(' ');
  const known = CONNECT_SCOPES.filter((one) => named.includes(one));
  return known.length ? known : [...CONNECT_SCOPES];
};
/** Whatever its capitals: telephones write "/mCp". It is the same connector. */
const isOurs = (target: string | null) => target === null || target.toLowerCase() === resource().toLowerCase();

/**
 * `null`: it cannot be trusted enough even to be answered, and the member is
 * told on our own page. With `error`, the assistant is told at its address.
 */
export async function readRequest(executor: Executor, params: URLSearchParams): Promise<Asked | { redirectUri: string; state: string; error: string } | null> {
  const clientId = params.get('client_id') ?? '';
  const redirectUri = params.get('redirect_uri') ?? '';
  const host = hostOf(redirectUri);
  if (!clientId || !host) return null;
  const [client] = await executor.select().from(connectClients).where(eq(connectClients.id, clientId)).limit(1);
  if (!client?.redirectUris.some((one) => sameAddress(redirectUri, one))) return null;
  const state = (params.get('state') ?? '').slice(0, STATE_MAX);
  const challenge = params.get('code_challenge');
  const refused = (error: string) => ({ redirectUri, state, error });
  if (params.get('response_type') !== 'code') return refused('unsupported_response_type');
  if (!validPkceValue(challenge) || params.get('code_challenge_method') !== 'S256') return refused('invalid_request');
  if (!isOurs(params.get('resource'))) return refused('invalid_target');
  return { clientId, redirectUri, challenge, state, scopes: wanted(params.get('scope')), host };
}

/** The assistant's address with our answer. `iss` says that it comes from us (RFC 9207). */
export function answerAddress(asked: { redirectUri: string; state: string }, answer: { code: string } | { error: string }): string {
  const url = new URL(asked.redirectUri);
  for (const [key, value] of Object.entries(answer)) url.searchParams.set(key, value);
  if (asked.state) url.searchParams.set('state', asked.state);
  url.searchParams.set('iss', issuer());
  return url.toString();
}

/** The member said yes. `studio`: and the founder, to his own studio, which no assistant can ask for. */
export async function allow(database: Database, userId: string, asked: Asked, studio = false): Promise<string> {
  const code = generateToken();
  const scopes: ConnectScope[] = studio && (await isFounder(database, { userId, status: 'active' })) ? [...asked.scopes, FOUNDER_SCOPE] : asked.scopes;
  await database.transaction(async (tx) => {
    const [member] = await tx.select({ status: users.status }).from(users).where(eq(users.id, userId)).limit(1);
    if (member?.status !== 'active') throw errors.validation('connect.error.confirm_first');
    const [grant] = await tx.insert(connectGrants).values({ userId, clientId: asked.clientId, host: asked.host, scopes }).returning({ id: connectGrants.id });
    await tx.insert(connectTokens).values({ hash: sha256(code), grantId: grant!.id, kind: 'code', redirectUri: asked.redirectUri, challenge: asked.challenge, expiresAt: new Date(Date.now() + CONNECT_RULES.codeSeconds * MS) });
    await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'connect.assistant_allowed', subjectType: 'connect_grant', subjectId: grant!.id, metadata: { host: asked.host, scopes } });
  });
  return code;
}

export type Tokens = { access_token: string; token_type: 'Bearer'; expires_in: number; refresh_token: string; scope: string };

async function hand(tx: Executor, grant: { id: string; scopes: string[] }, now: Date): Promise<Tokens> {
  const access = `${ACCESS_START}${generateToken()}`;
  const refresh = `${REFRESH_START}${generateToken()}`;
  await tx.insert(connectTokens).values([
    { hash: sha256(access), grantId: grant.id, kind: 'access', expiresAt: new Date(now.getTime() + CONNECT_RULES.accessMinutes * MINUTE) },
    { hash: sha256(refresh), grantId: grant.id, kind: 'refresh', expiresAt: new Date(now.getTime() + CONNECT_RULES.refreshDays * DAY) },
  ]);
  return { access_token: access, token_type: 'Bearer', expires_in: CONNECT_RULES.accessMinutes * 60, refresh_token: refresh, scope: grant.scopes.join(' ') };
}

/**
 * Trades a code, or what renews, for a new pass. Each is good once. One that
 * comes back a second time is in two hands, and nobody can tell which is the
 * right one: the whole connection ends, and the member lets it in again.
 */
export async function trade(database: Database, form: URLSearchParams, now = new Date()): Promise<Tokens> {
  const type = form.get('grant_type');
  if (type !== 'authorization_code' && type !== 'refresh_token') throw new OAuthError('unsupported_grant_type', 'authorization_code or refresh_token');
  if (!isOurs(form.get('resource'))) throw new OAuthError('invalid_target', 'Unknown resource');
  const kind = type === 'authorization_code' ? 'code' : 'refresh';
  const given = form.get(kind === 'code' ? 'code' : 'refresh_token');
  const clientId = form.get('client_id');
  if (!given || !clientId) throw new OAuthError('invalid_request', 'Missing parameter');
  const bad = new OAuthError('invalid_grant', 'It is not valid, or not any more');
  // The end of a stolen connection has to be kept, so it is told after the transaction and not thrown inside it.
  const outcome = await database.transaction(async (tx): Promise<Tokens | null> => {
    const [row] = await tx
      .select({ token: connectTokens, grant: connectGrants, status: users.status })
      .from(connectTokens)
      .innerJoin(connectGrants, eq(connectGrants.id, connectTokens.grantId))
      .innerJoin(users, eq(users.id, connectGrants.userId))
      .where(and(eq(connectTokens.hash, sha256(given)), eq(connectTokens.kind, kind)))
      .for('update', { of: connectTokens })
      .limit(1);
    if (!row || row.grant.clientId !== clientId || row.grant.revokedAt || row.status !== 'active' || row.token.expiresAt <= now) return null;
    if (row.token.usedAt && (kind === 'code' || now.getTime() - row.token.usedAt.getTime() > CONNECT_RULES.refreshGraceSeconds * MS)) {
      await tx.update(connectGrants).set({ revokedAt: now }).where(eq(connectGrants.id, row.grant.id));
      await recordAudit(tx, { actorType: 'system', action: 'connect.assistant_ended', subjectType: 'connect_grant', subjectId: row.grant.id, metadata: { reason: `${kind}_used_twice` } });
      return null;
    }
    if (kind === 'code' && (form.get('redirect_uri') !== row.token.redirectUri || !pkceMatches(form.get('code_verifier') ?? '', row.token.challenge ?? ''))) return null;
    await tx.update(connectTokens).set({ usedAt: row.token.usedAt ?? now }).where(eq(connectTokens.hash, row.token.hash));
    if (kind === 'code') await tx.update(connectGrants).set({ connectedAt: now }).where(eq(connectGrants.id, row.grant.id));
    return hand(tx, row.grant, now);
  });
  if (!outcome) throw bad;
  return outcome;
}

/** The assistant itself says that it is done (RFC 7009). Nothing is said about whether there was anything to end. */
export async function revokeToken(executor: Executor, token: string): Promise<void> {
  await executor.update(connectGrants).set({ revokedAt: new Date() }).where(and(isNull(connectGrants.revokedAt), exists(executor.select({ one: sql`1` }).from(connectTokens).where(and(eq(connectTokens.hash, sha256(token)), eq(connectTokens.grantId, connectGrants.id))))));
}

export type GrantView = { id: string; host: AssistantHost; mine: boolean; studio: boolean; createdAt: Date; lastUsedAt: Date | null };

export async function listGrants(executor: Executor, userId: string): Promise<GrantView[]> {
  const rows = await executor.select().from(connectGrants).where(and(eq(connectGrants.userId, userId), isNull(connectGrants.revokedAt), isNotNull(connectGrants.connectedAt))).orderBy(desc(connectGrants.createdAt));
  return rows.map(({ id, host, scopes, createdAt, lastUsedAt }) => ({ id, host: host as AssistantHost, mine: scopes.includes('mine'), studio: scopes.includes(FOUNDER_SCOPE), createdAt, lastUsedAt }));
}

export async function endGrant(database: Database, params: { userId: string; id: string }): Promise<void> {
  await database.transaction(async (tx) => {
    const gone = await tx.update(connectGrants).set({ revokedAt: new Date() }).where(and(eq(connectGrants.id, params.id), eq(connectGrants.userId, params.userId), isNull(connectGrants.revokedAt))).returning({ id: connectGrants.id });
    if (gone.length) await recordAudit(tx, { actorType: 'user', actorUserId: params.userId, action: 'connect.assistant_ended', subjectType: 'connect_grant', subjectId: params.id });
  });
}

/** Passes that ran out, connections that ended or were never collected, and assistants nobody let in. */
export async function connectUpkeep(database: Database, now = new Date()): Promise<{ tokens: number; grants: number; clients: number }> {
  const kept = new Date(now.getTime() - CONNECT_RULES.clientKeepDays * DAY);
  const tokens = await database.delete(connectTokens).where(lt(connectTokens.expiresAt, now)).returning({ hash: connectTokens.hash });
  // With nothing left to renew it, a connection is over.
  const grants = await database
    .delete(connectGrants)
    .where(and(lt(connectGrants.createdAt, kept), not(exists(database.select({ one: sql`1` }).from(connectTokens).where(eq(connectTokens.grantId, connectGrants.id))))))
    .returning({ id: connectGrants.id });
  const clients = await database
    .delete(connectClients)
    .where(and(lt(connectClients.createdAt, kept), not(exists(database.select({ one: sql`1` }).from(connectGrants).where(eq(connectGrants.clientId, connectClients.id))))))
    .returning({ id: connectClients.id });
  return { tokens: tokens.length, grants: grants.length, clients: clients.length };
}
