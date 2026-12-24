import { createHash, randomBytes } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { CONNECT_RULES } from '@/config/business-rules';
import { hostOf, sameAddress } from '@/config/connect';
import { closeDb, db } from '@/server/db/client';
import { connectClients, connectGrants, connectKeys, connectTokens, users } from '@/server/db/schema';
import { callerOf, type Caller } from '@/server/domains/connect/caller';
import { ask } from '@/server/domains/connect/http';
import { createKey, listKeys, revokeKey } from '@/server/domains/connect/keys';
import { answerMcp } from '@/server/domains/connect/mcp';
import { allow, answerAddress, connectUpkeep, endGrant, issuer, listGrants, readRequest, registerClient, resource, revokeToken, trade, type Asked } from '@/server/domains/connect/oauth';
import { TOOLS } from '@/server/domains/connect/tools';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { register } from '@/server/domains/identity/service';
import { validateSession } from '@/server/auth/session';
import { resetTransactionalData } from '../helpers/database';

/** A member's own AI (docs/CONNECT.md): who is let in, what for, and how it ends. */
const context = { networkHash: null, addressHash: 'connect', deviceFingerprint: null, userAgent: 'vitest' };
const CLAUDE = 'https://claude.ai/api/mcp/auth_callback';
const bearer = (token: string) => new Headers({ authorization: `Bearer ${token}` });

async function person(status: 'active' | 'pending_verification' = 'active'): Promise<string> {
  const { userId } = await register(db(), { email: `connect-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Prueba', locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status }).where(eq(users.id, userId));
  return userId;
}

async function begin(redirectUri = CLAUDE, change: Record<string, string> = {}) {
  // With every kind of character that a verifier may have: the official library writes them all.
  const verifier = `${randomBytes(32).toString('base64url')}.~-_`;
  const client = await registerClient(db(), { redirect_uris: [redirectUri], client_name: 'Claude' });
  const params = new URLSearchParams({ response_type: 'code', client_id: client.id, redirect_uri: redirectUri, state: 'abc', code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', resource: resource(), scope: 'search mine', ...change });
  return { verifier, client, asked: await readRequest(db(), params) };
}
async function letIn(userId: string, change: Record<string, string> = {}) {
  const { verifier, client, asked } = await begin(CLAUDE, change);
  const code = await allow(db(), userId, asked as Asked);
  const form = new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, client_id: client.id, redirect_uri: CLAUDE, resource: resource() });
  return { form, client, tokens: await trade(db(), form) };
}
const renewal = (clientId: string, token: string) => new URLSearchParams({ grant_type: 'refresh_token', refresh_token: token, client_id: clientId });

describe('a member\'s own AI', () => {
  beforeEach(resetTransactionalData);
  afterAll(closeDb);

  it('sends an answer only to Claude, to ChatGPT or to the member\'s own computer', () => {
    expect([CLAUDE, 'https://chatgpt.com/connector_platform_oauth_redirect', 'https://chatgpt.com/connector/oauth/abc123', 'http://localhost:3118/callback', 'http://127.0.0.1:9/x'].map(hostOf)).toEqual(['claude', 'chatgpt', 'chatgpt', 'computer', 'computer']);
    for (const bad of ['https://claude.ai.evil.example/api/mcp/auth_callback', 'https://evil.example/', 'http://claude.ai/api/mcp/auth_callback', 'https://claude.ai/logout?next=x', 'https://chatgpt.com/connector/oauth/', 'https://chatgpt.com/connector/oauth/../../x', 'https://user@claude.ai/api/mcp/auth_callback', 'http://localhost.evil.example/', 'javascript:alert(1)', 'nada', `${CLAUDE}#x`]) expect(hostOf(bad), bad).toBeNull();
    expect(sameAddress('http://localhost:5000/callback', 'http://localhost/callback')).toBe(true);
    expect(sameAddress('http://localhost:5000/other', 'http://localhost/callback')).toBe(false);
    expect(sameAddress(`${CLAUDE}?x=1`, CLAUDE)).toBe(false);
  });

  it('lets an assistant in with its member\'s yes, once per code', async () => {
    const userId = await person();
    const { form, tokens } = await letIn(userId);
    expect(tokens).toMatchObject({ token_type: 'Bearer', expires_in: 3600, scope: 'search mine' });
    expect(await callerOf(db(), bearer(tokens.access_token))).toMatchObject({ userId, scopes: ['search', 'mine'] });
    expect(await listGrants(db(), userId)).toMatchObject([{ host: 'claude', mine: true }]);
    // What renews is not a pass, and neither of them opens the site.
    expect(await callerOf(db(), bearer(tokens.refresh_token))).toBeNull();
    expect(await validateSession(db(), tokens.access_token)).toBeNull();
    // The same code again: somebody else has it, so everything it gave ends.
    await expect(trade(db(), form)).rejects.toMatchObject({ error: 'invalid_grant' });
    expect(await callerOf(db(), bearer(tokens.access_token))).toBeNull();
  });

  it('keeps no secret, only what each one hashes to', async () => {
    const userId = await person();
    const { tokens } = await letIn(userId);
    const key = await createKey(db(), { userId, name: 'Mi asistente', mine: false });
    const kept = JSON.stringify([await db().select().from(connectTokens), await db().select().from(connectKeys), await db().select().from(connectGrants)]);
    for (const secret of [key, tokens.access_token, tokens.refresh_token]) expect(kept).not.toContain(secret);
  });

  it('refuses a request that it cannot trust, and tells the assistant about the rest', async () => {
    const { client } = await begin();
    const params = (change: Record<string, string>) => new URLSearchParams({ client_id: client.id, redirect_uri: CLAUDE, state: 's', response_type: 'code', ...change });
    expect(await readRequest(db(), params({ client_id: 'yvc_nobody' }))).toBeNull();
    expect(await readRequest(db(), params({ redirect_uri: 'https://evil.example/' }))).toBeNull();
    expect(await readRequest(db(), params({ redirect_uri: 'https://claude.com/api/mcp/auth_callback' }))).toBeNull();
    expect((await begin(CLAUDE, { code_challenge_method: 'plain' })).asked).toMatchObject({ error: 'invalid_request' });
    expect((await begin(CLAUDE, { response_type: 'token' })).asked).toMatchObject({ error: 'unsupported_response_type' });
    expect((await begin(CLAUDE, { resource: 'https://evil.example/mcp' })).asked).toMatchObject({ error: 'invalid_target' });
    // As a telephone's keyboard writes it: the same connector.
    expect((await begin(CLAUDE, { resource: resource().replace('/mcp', '/mCp') })).asked).toMatchObject({ host: 'claude' });
    await expect(registerClient(db(), { redirect_uris: [CLAUDE, 'https://evil.example/'], client_name: 'Claude' })).rejects.toMatchObject({ error: 'invalid_redirect_uri' });
    await expect(registerClient(db(), null)).rejects.toMatchObject({ error: 'invalid_client_metadata' });
    const back = new URL(answerAddress({ redirectUri: CLAUDE, state: 'a b' }, { error: 'access_denied' }));
    expect(Object.fromEntries(back.searchParams)).toEqual({ error: 'access_denied', state: 'a b', iss: issuer() });
  });

  it('gives nothing for a code without its verifier, its address or its owner', async () => {
    const userId = await person();
    const { verifier, client, asked } = await begin();
    const code = await allow(db(), userId, asked as Asked);
    const good = { grant_type: 'authorization_code', code, code_verifier: verifier, client_id: client.id, redirect_uri: CLAUDE };
    const other = await registerClient(db(), { redirect_uris: [CLAUDE] });
    for (const change of [{ code_verifier: 'x'.repeat(43) }, { redirect_uri: 'http://localhost/x' }, { client_id: other.id }]) await expect(trade(db(), new URLSearchParams({ ...good, ...change }))).rejects.toMatchObject({ error: 'invalid_grant' });
    await expect(trade(db(), new URLSearchParams({ ...good, resource: 'https://evil.example' }))).rejects.toMatchObject({ error: 'invalid_target' });
    await expect(trade(db(), new URLSearchParams(good), new Date(Date.now() + (CONNECT_RULES.codeSeconds + 1) * 1000))).rejects.toMatchObject({ error: 'invalid_grant' });
    await expect(trade(db(), new URLSearchParams({ grant_type: 'password' }))).rejects.toMatchObject({ error: 'unsupported_grant_type' });
    expect(await trade(db(), new URLSearchParams(good))).toHaveProperty('access_token');
  });

  it('renews, forgives an answer that was lost, and ends a connection whose renewal was stolen', async () => {
    const userId = await person();
    const { client, tokens } = await letIn(userId);
    const next = await trade(db(), renewal(client.id, tokens.refresh_token));
    expect(next.refresh_token).not.toBe(tokens.refresh_token);
    const again = await trade(db(), renewal(client.id, tokens.refresh_token));
    expect(await callerOf(db(), bearer(again.access_token))).not.toBeNull();
    const later = new Date(Date.now() + (CONNECT_RULES.refreshGraceSeconds + 5) * 1000);
    await expect(trade(db(), renewal(client.id, tokens.refresh_token), later)).rejects.toMatchObject({ error: 'invalid_grant' });
    expect(await callerOf(db(), bearer(next.access_token))).toBeNull();
    await expect(trade(db(), renewal(client.id, next.refresh_token))).rejects.toMatchObject({ error: 'invalid_grant' });
  });

  it('ends when its member says so, when the assistant does, and when the account is closed or stopped', async () => {
    const [ana, luis] = [await person(), await person()];
    const first = await letIn(ana);
    const [grant] = await listGrants(db(), ana);
    await endGrant(db(), { userId: luis, id: grant!.id });
    expect(await callerOf(db(), bearer(first.tokens.access_token))).not.toBeNull();
    await endGrant(db(), { userId: ana, id: grant!.id });
    expect(await callerOf(db(), bearer(first.tokens.access_token))).toBeNull();

    const [second, third] = [await letIn(ana), await letIn(ana)];
    await revokeToken(db(), second.tokens.refresh_token);
    expect(await callerOf(db(), bearer(second.tokens.access_token))).toBeNull();
    expect(await callerOf(db(), bearer(third.tokens.access_token))).not.toBeNull();

    const key = await createKey(db(), { userId: ana, name: 'x', mine: true });
    await db().update(users).set({ status: 'suspended' }).where(eq(users.id, ana));
    expect([await callerOf(db(), bearer(key)), await callerOf(db(), bearer(third.tokens.access_token))]).toEqual([null, null]);
    await db().update(users).set({ status: 'active' }).where(eq(users.id, ana));
    expect(await callerOf(db(), bearer(key))).not.toBeNull();
    await db().transaction((tx) => deleteOwnAccount(tx, { userId: ana }));
    expect([await callerOf(db(), bearer(key)), await callerOf(db(), bearer(third.tokens.access_token))]).toEqual([null, null]);
  });

  it('makes keys for a confirmed member, up to a number, and forgets the ones they delete', async () => {
    const userId = await person();
    const key = await createKey(db(), { userId, name: '  Mi asistente  ', mine: false });
    expect(await callerOf(db(), new Headers({ 'x-api-key': key }))).toMatchObject({ userId, scopes: ['search'] });
    const [view] = await listKeys(db(), userId);
    expect(view).toMatchObject({ name: 'Mi asistente', ending: key.slice(-4), mine: false });
    expect(view!.lastUsedAt).not.toBeNull();
    await revokeKey(db(), { userId: await person(), id: view!.id });
    expect(await callerOf(db(), bearer(key))).not.toBeNull();
    await revokeKey(db(), { userId, id: view!.id });
    expect(await callerOf(db(), bearer(key))).toBeNull();
    await expect(createKey(db(), { userId, name: ' ', mine: false })).rejects.toMatchObject({ messageKey: 'connect.error.name' });
    for (let n = 0; n < CONNECT_RULES.keysMax; n += 1) await createKey(db(), { userId, name: `k${n}`, mine: false });
    await expect(createKey(db(), { userId, name: 'otra', mine: false })).rejects.toMatchObject({ messageKey: 'connect.error.too_many' });
    await expect(createKey(db(), { userId: await person('pending_verification'), name: 'x', mine: false })).rejects.toMatchObject({ messageKey: 'connect.error.confirm_first' });
  });

  it('speaks the protocol of today and the ones before', async () => {
    const run = async (name: string) => ({ ran: name });
    const old = (method: string, params: unknown = {}, headers = {}) => answerMcp({ jsonrpc: '2.0', id: 1, method, params }, new Headers(headers), run);
    expect((await old('initialize', { protocolVersion: '2025-06-18' })).body).toMatchObject({ result: { protocolVersion: '2025-06-18', serverInfo: { name: 'yavaya' } } });
    expect((await old('initialize', { protocolVersion: '1999-01-01' })).body).toMatchObject({ result: { protocolVersion: '2025-11-25' } });
    expect((await answerMcp({ jsonrpc: '2.0', method: 'notifications/initialized' }, new Headers(), run))).toEqual({ status: 202, body: null });
    expect((await old('ping')).body).toMatchObject({ result: {} });
    expect((await old('nada')).body).toMatchObject({ error: { code: -32601 } });

    const now = (method: string, params: Record<string, unknown> = {}, headers: Record<string, string> = {}) =>
      answerMcp({ jsonrpc: '2.0', id: 'a', method, params: { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } } }, new Headers({ 'mcp-protocol-version': '2026-07-28', 'mcp-method': method, ...headers }), run);
    expect((await now('server/discover')).body).toMatchObject({ result: { resultType: 'complete', supportedVersions: expect.arrayContaining(['2026-07-28', '2025-11-25']), cacheScope: 'private' } });
    expect((await now('tools/list')).body).toMatchObject({ result: { tools: expect.any(Array), ttlMs: expect.any(Number) } });
    expect((await now('tools/call', { name: 'search_jobs' }, { 'mcp-name': 'search_jobs' })).body).toMatchObject({ result: { resultType: 'complete', structuredContent: { ran: 'search_jobs' } } });
    expect((await now('tools/call', { name: 'search_jobs' }, { 'mcp-name': `=?base64?${Buffer.from('search_jobs').toString('base64')}?=` })).status).toBe(200);
    expect(await now('tools/call', { name: 'search_jobs' }, { 'mcp-name': 'my_listings' })).toMatchObject({ status: 400, body: { error: { code: -32020 } } });
    expect(await now('initialize')).toMatchObject({ status: 404, body: { error: { code: -32601 } } });
    expect(await old('tools/list', {}, { 'mcp-protocol-version': '1900-01-01' })).toMatchObject({ status: 400, body: { error: { code: -32022, data: { requested: '1900-01-01' } } } });
    for (const bad of [null, [], 'x', { jsonrpc: '2.0' }, { jsonrpc: '2.0', id: {}, method: 'ping' }]) expect((await answerMcp(bad, new Headers(), run)).status).toBe(400);
  });

  it('has tools that only look and prepare, each with what it takes', async () => {
    const answer = await answerMcp({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, new Headers(), async () => ({}));
    const { tools } = answer.body!.result as { tools: Array<{ name: string; inputSchema: { type: string }; annotations: { readOnlyHint: boolean } }> };
    expect(tools).toHaveLength(TOOLS.length);
    for (const tool of tools) expect(tool).toMatchObject({ inputSchema: { type: 'object' }, annotations: { readOnlyHint: true, destructiveHint: false } });
  });

  it('answers every search, prepares a listing without saving it, and keeps to what was allowed', async () => {
    const userId = await person();
    const caller: Caller = { userId, locale: 'es', scopes: ['search'] };
    for (const [name, args] of [['search_listings', { query: 'bici' }], ['check_price', { query: 'bici' }], ['search_jobs', {}], ['search_notices', { district: 'hogar' }], ['search_pets', {}], ['search_places', { query: 'managua' }]] as const) expect(await ask(caller, name, args), name).toBeTypeOf('object');
    const { url, published } = await ask(caller, 'prepare_listing', { title: 'Bicicleta & casco', price: 1500, currency: 'NIO', category: 'sports', condition: 'used' });
    expect(published).toBe(false);
    const said = new URL(String(url));
    expect([said.pathname, said.search, Object.fromEntries(new URLSearchParams(said.hash.slice(1)))]).toEqual(['/mercadito/listo', '', { t: 'Bicicleta & casco', p: '1500', m: 'NIO', c: 'sports', e: 'used' }]);
    await expect(ask(caller, 'my_listings', {})).rejects.toMatchObject({ status: 403 });
    expect(await ask({ ...caller, scopes: ['search', 'mine'] }, 'my_listings', {})).toEqual({ items: [] });
    await expect(ask(caller, 'search_listings', { page: 0 })).rejects.toThrow('page');
    await expect(ask(caller, 'search_listings', { place: 'Xyzzyx' })).rejects.toThrow('No place called');
    await expect(ask(caller, 'get_listing', { id: crypto.randomUUID() })).rejects.toThrow('no listing');
  });

  it('counts the questions of one member, whatever asks them', async () => {
    const caller: Caller = { userId: await person(), locale: 'es', scopes: ['search'] };
    const { rateLimitCounters } = await import('@/server/db/schema');
    await db().insert(rateLimitCounters).values({ key: `connect_call:${caller.userId}`, windowStart: new Date(), count: String(CONNECT_RULES.callsPerHour), expiresAt: new Date(Date.now() + 600_000) });
    await expect(ask(caller, 'search_jobs', {})).rejects.toMatchObject({ status: 429 });
  });

  it('forgets what ran out and who was never let in, and nothing that is in use', async () => {
    const userId = await person();
    const used = await letIn(userId);
    const waiting = await registerClient(db(), { redirect_uris: [CLAUDE] });
    expect(await connectUpkeep(db())).toEqual({ tokens: 0, grants: 0, clients: 0 });
    const inDays = (days: number) => new Date(Date.now() + days * 86_400_000);
    await connectUpkeep(db(), inDays(CONNECT_RULES.clientKeepDays + 1));
    expect((await db().select({ id: connectClients.id }).from(connectClients)).map(({ id }) => id)).toEqual([used.client.id]);
    expect(waiting.id).not.toBe(used.client.id);
    expect(await trade(db(), renewal(used.client.id, used.tokens.refresh_token))).toHaveProperty('access_token');
    await connectUpkeep(db(), inDays(CONNECT_RULES.refreshDays + 1));
    expect([await db().select().from(connectGrants), await db().select().from(connectClients)]).toEqual([[], []]);
  });

  it("writes a paper for a member's own assistant and publishes nothing", async () => {
    const tool = TOOLS.find(({ name }) => name === 'prepare_paper')!;
    const args = tool.input.parse({ kind: 'quote', me: 'Taller Moreno', other: 'Rosa', currency: 'NIO', items: [{ what: 'Puerta', many: 2, each: 3500 }] });
    const answer = await tool.run(args as never, { database: db(), caller: { locale: 'es' } as Caller });
    expect(answer).toMatchObject({ paper: 'Cotización', still_missing: [{ field: 'valid' }, { field: 'place' }, { field: 'date' }] });
    expect(answer.text).toContain('C$7,000.00');
    expect(answer.link).toMatch(/\/roxi\/cartas\/cotizacion#/);
    expect(tool.input.safeParse({ kind: 'cheque' }).success).toBe(false);
  });
});
