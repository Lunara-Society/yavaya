import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { CONNECT_RULES } from '@/config/business-rules';
import { resetServerEnvCache } from '@/config/env';
import { closeDb, db } from '@/server/db/client';
import { connectKeys, filmCreditLedger, filmJobs, userRoles, users } from '@/server/db/schema';
import { grantRole } from '@/server/domains/access/authorize';
import { callerOf, type Caller } from '@/server/domains/connect/caller';
import { ask } from '@/server/domains/connect/http';
import { createKey, listKeys } from '@/server/domains/connect/keys';
import { answerMcp } from '@/server/domains/connect/mcp';
import { allow, listGrants, registerClient } from '@/server/domains/connect/oauth';
import { STUDIO_TOOLS } from '@/server/domains/connect/studio';
import { TOOLS, toolsFor } from '@/server/domains/connect/tools';
import { register } from '@/server/domains/identity/service';
import { useMediaStorageForTests } from '@/server/domains/media/storage';
import { resetTransactionalData } from '../helpers/database';
import { KEY, StandIn } from '../helpers/higgsfield';
import { MemoryStorage } from '../helpers/memory-storage';

/** Yavaya Studio from the founder's own Claude, ChatGPT and programs (docs/CONNECT.md): his alone, and never without a price first. */
const context = { networkHash: null, addressHash: 'connect-studio', deviceFingerprint: null, userAgent: 'vitest' };
const CALLBACK = 'https://claude.ai/api/mcp/auth_callback';
const bearer = (token: string) => new Headers({ authorization: `Bearer ${token}` });
let api: StandIn;

async function person(): Promise<{ userId: string; email: string }> {
  const email = `studio-${crypto.randomUUID()}@example.com`;
  const { userId } = await register(db(), { email, password: 'a-sufficiently-long-passphrase', displayName: 'Prueba', locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  return { userId, email };
}
async function founder(): Promise<string> {
  const { userId, email } = await person();
  await grantRole(db(), { userId, roleKey: 'admin', grantedBy: null });
  vi.stubEnv('PRIMARY_ADMIN_EMAIL', email);
  resetServerEnvCache();
  return userId;
}
const callerWith = async (userId: string): Promise<Caller> => (await callerOf(db(), bearer(await createKey(db(), { userId, name: 'x', mine: true, studio: true }))))!;
const speak = async (caller: Caller, method: string, params: Record<string, unknown> = {}) => (await answerMcp({ jsonrpc: '2.0', id: 1, method, params }, new Headers(), (name, args) => ask(caller, name, args), toolsFor(caller))).body as { result?: Record<string, unknown>; error?: { message: string } };

beforeEach(async () => {
  await resetTransactionalData();
  await db().delete(filmJobs);
  api = new StandIn();
  vi.stubGlobal('fetch', api.fetch);
  vi.stubEnv('HIGGSFIELD_API_KEY', KEY);
  resetServerEnvCache();
  useMediaStorageForTests(new MemoryStorage());
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  resetServerEnvCache();
  useMediaStorageForTests(null);
});
afterAll(closeDb);

describe('the studio, from an assistant', () => {
  it('does not exist for anybody but the founder, not even for another administrator who asks for it', async () => {
    await founder();
    const { userId } = await person();
    await grantRole(db(), { userId, roleKey: 'admin', grantedBy: null });
    const caller = await callerWith(userId);
    expect(caller.scopes).toEqual(['search', 'mine']);
    expect((await listKeys(db(), userId))[0]).toMatchObject({ studio: false });
    const client = await registerClient(db(), { redirect_uris: [CALLBACK] });
    await allow(db(), userId, { clientId: client.id, redirectUri: CALLBACK, challenge: 'c', state: '', scopes: ['search'], host: 'claude' }, true);
    // Even written into the key by hand, it opens nothing.
    await db().update(connectKeys).set({ scopes: ['search', 'studio'] }).where(eq(connectKeys.userId, userId));
    const key = await createKey(db(), { userId, name: 'y', mine: false });
    await db().update(connectKeys).set({ scopes: ['search', 'studio'] }).where(eq(connectKeys.userId, userId));
    const forced = (await callerOf(db(), bearer(key)))!;
    expect(forced.scopes).toEqual(['search']);
    for (const { name } of STUDIO_TOOLS) {
      await expect(ask(forced, name, {}), name).rejects.toThrow('Unknown tool');
      expect((await speak(forced, 'tools/call', { name, arguments: {} })).error?.message).toContain('Unknown tool');
    }
    const listed = (await speak(forced, 'tools/list')).result!.tools as unknown[];
    expect(listed).toHaveLength(TOOLS.length);
    expect(JSON.stringify([listed, (await speak(forced, 'initialize')).result])).not.toMatch(/studio/i);
    // Whatever the caller claims to be, the service asks again.
    await expect(ask({ ...forced, scopes: ['search', 'studio'] }, 'studio_price', { prompt: 'x' })).rejects.toThrow();
    expect(api.calls).toHaveLength(0);
  });

  it('is given by the founder only when he says so, and ends with his role', async () => {
    const userId = await founder();
    const plain = (await callerOf(db(), bearer(await createKey(db(), { userId, name: 'sin', mine: true }))))!;
    expect(plain.scopes).not.toContain('studio');
    const client = await registerClient(db(), { redirect_uris: [CALLBACK] });
    await allow(db(), userId, { clientId: client.id, redirectUri: CALLBACK, challenge: 'c', state: '', scopes: ['search', 'mine'], host: 'claude' }, true);
    const key = await createKey(db(), { userId, name: 'con', mine: true, studio: true });
    expect((await callerOf(db(), bearer(key)))!.scopes).toContain('studio');
    await db().delete(userRoles).where(eq(userRoles.userId, userId));
    expect((await callerOf(db(), bearer(key)))!.scopes).not.toContain('studio');
    expect(await listGrants(db(), userId)).toEqual([]);
  });

  it('says the price first, makes it only for that price, and takes no credits', async () => {
    const caller = await callerWith(await founder());
    const tools = (await speak(caller, 'tools/list')).result!.tools as Array<{ name: string; annotations: Record<string, boolean> }>;
    expect(tools).toHaveLength(TOOLS.length + STUDIO_TOOLS.length);
    expect(tools.filter(({ annotations }) => !annotations.readOnlyHint).map(({ name, annotations }) => [name, annotations.destructiveHint])).toEqual([['studio_make', true]]);
    expect(String((await speak(caller, 'initialize')).result!.instructions)).toContain('wait for their yes');

    const price = (await ask(caller, 'studio_price', { prompt: 'Una calle de León al amanecer', seconds: 10 })) as { id: string; total_usd: number };
    expect(price.total_usd).toBe(0.4);
    expect(api.ordered()).toHaveLength(0);
    await expect(ask(caller, 'studio_make', { id: price.id, total_usd: 0.1 })).rejects.toMatchObject({ status: 409 });
    expect(api.ordered()).toHaveLength(0);
    expect(await ask(caller, 'studio_make', { id: price.id, total_usd: 0.4 })).toMatchObject({ films: [{ state: 'queued', usd: 0.4 }] });
    await expect(ask(caller, 'studio_make', { id: price.id, total_usd: 0.4 })).rejects.toThrow();
    expect(api.ordered()).toHaveLength(1);
    expect(await db().select().from(filmCreditLedger)).toEqual([]);

    api.state = { status: 'completed', video: { url: 'https://cdn.test/out.mp4' } };
    await db().update(filmJobs).set({ checkedAt: new Date(0) });
    const { items } = (await ask(caller, 'studio_films', {})) as { items: Array<Record<string, unknown>> };
    expect(items).toMatchObject([{ state: 'completed', engine: 'muse-video-2', resolution: '720p', url: expect.stringContaining('/estudio/film/') }]);
    // Neither the key nor the provider's own address of the file is in an answer.
    expect(JSON.stringify(items)).not.toMatch(/cdn\.test|test-key/);
    expect(await ask(caller, 'studio_library', {})).toMatchObject({ items: [] });
  });

  it('stops after so many films in a day', async () => {
    const caller = await callerWith(await founder());
    for (let made = 0; made < CONNECT_RULES.filmsPerDay; made += 1) await ask(caller, 'studio_make', { id: crypto.randomUUID(), total_usd: 1 }).catch(() => undefined);
    const price = (await ask(caller, 'studio_price', { prompt: 'x' })) as { id: string; total_usd: number };
    await expect(ask(caller, 'studio_make', { id: price.id, total_usd: price.total_usd })).rejects.toMatchObject({ status: 429 });
    expect(api.ordered()).toHaveLength(0);
  });
});
