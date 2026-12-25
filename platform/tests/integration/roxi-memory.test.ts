import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { auditEvents, roxiConversations, roxiItems, roxiMemorySettings, users } from '@/server/db/schema';
import { resetServerEnvCache } from '@/config/env';
import { ROXI_MEMORY_RULES } from '@/config/business-rules';
import { register } from '@/server/domains/identity/service';
import { listNotifications } from '@/server/domains/notifications/service';
import { addItem, cleanBody, deleteItem, listItems, memoryForRoxi, privateCount, updateItem } from '@/server/domains/roxi/items';
import { keepList, memberList } from '@/server/domains/roxi/list';
import { closePrivate, eraseConversations, forgetEverything, memoryState, openWithPin, removePin, savePermission, setPin } from '@/server/domains/roxi/memory';
import { resetTransactionalData } from '../helpers/database';

/**
 * What a member lets Roxi remember (docs/roxi/MEMORY.md): asked once and in
 * two parts, private things apart and behind a PIN, some things never kept,
 * and forgetting that forgets.
 */

const signedIn = { user: { userId: '' }, sessionId: '00000000-0000-4000-8000-000000000001', createdAt: new Date() };
vi.mock('@/server/auth/context', async (original) => ({ ...(await original<object>()), currentSession: async () => signedIn }));

const context = { networkHash: null, addressHash: 'roxi-memory-test', deviceFingerprint: null, userAgent: 'vitest' };
/** Two sign-ins of the same person. */
const PHONE = '00000000-0000-4000-8000-000000000001';
const OTHER_PHONE = '00000000-0000-4000-8000-000000000002';
const fact = (title: string, topic?: string) => ({ kind: 'fact' as const, body: cleanBody({ title, topic }) });

async function member() {
  const { userId } = await register(db(), { email: `memory-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Vecina', locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  signedIn.user.userId = userId;
  return userId;
}

const roxi = async (body: Record<string, unknown>) => {
  const { POST } = await import('@/app/api/roxi/memory/route');
  const response = await POST(new Request('https://yavaya.lat/api/roxi/memory', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://yavaya.lat', 'x-forwarded-host': 'yavaya.lat' }, body: JSON.stringify(body) }));
  return (await response.json()) as Record<string, unknown> & { ok: boolean; error?: string; saved?: { private: boolean } };
};

beforeEach(async () => {
  await resetTransactionalData();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  resetServerEnvCache();
});
afterAll(async () => {
  await closeDb();
});

describe('the permission', () => {
  it('starts unanswered, and unanswered means no', async () => {
    const userId = await member();
    expect((await memoryState(db(), userId, PHONE)).permission).toEqual({ answered: false, general: false, sensitive: false, since: null });
  });

  it('keeps the answer, both dates and a record that it was asked, without what was remembered', async () => {
    const userId = await member();
    const now = new Date('2026-12-24T10:00:00Z');
    await db().transaction((tx) => savePermission(tx, userId, { general: true, sensitive: false }, now));
    expect((await memoryState(db(), userId, PHONE)).permission).toEqual({ answered: true, general: true, sensitive: false, since: now });
    const [record] = await db().select().from(auditEvents).where(and(eq(auditEvents.actorUserId, userId), eq(auditEvents.action, 'roxi.memory_permission')));
    expect(record!.metadata).toMatchObject({ general: true, sensitive: false, wording: ROXI_MEMORY_RULES.wording });
    // Widening it later does not move the first date.
    await db().transaction((tx) => savePermission(tx, userId, { general: true, sensitive: true }, new Date('2026-12-25T10:00:00Z')));
    const [row] = await db().select().from(roxiMemorySettings).where(eq(roxiMemorySettings.userId, userId));
    expect(row!.generalAt).toEqual(now);
    expect(row!.sensitiveAt).toEqual(new Date('2026-12-25T10:00:00Z'));
  });

  it('never leaves health, money and faith on alone', async () => {
    const userId = await member();
    expect(await db().transaction((tx) => savePermission(tx, userId, { general: false, sensitive: true }))).toMatchObject({ answered: true, general: false, sensitive: false });
  });

  it('asks again when the text changes: a yes to another text is not a yes to this one', async () => {
    const userId = await member();
    await db().transaction((tx) => savePermission(tx, userId, { general: true, sensitive: true }));
    await db().update(roxiMemorySettings).set({ wording: '2025-01-01' }).where(eq(roxiMemorySettings.userId, userId));
    expect((await memoryState(db(), userId, PHONE)).permission).toMatchObject({ answered: false, general: false, sensitive: false });
  });
});

describe('what Roxi may save', () => {
  it('sends her back to ask when she saves on her own without permission', async () => {
    const userId = await member();
    expect(await roxi({ action: 'add', kind: 'fact', title: 'Me gusta el café', topic: 'likes', asked: false })).toEqual({ ok: false, error: 'ask_first' });
    expect(await listItems(db(), userId)).toHaveLength(0);
    // Having asked, or an agent from before this existed, which always asked.
    expect(await roxi({ action: 'add', kind: 'fact', title: 'Me gusta el café', topic: 'likes', asked: true })).toMatchObject({ ok: true });
    expect(await roxi({ action: 'add', kind: 'fact', title: 'Tengo dos hijas' })).toMatchObject({ ok: true });
  });

  it('with the everyday yes, saves everyday things alone and still asks before health, money and faith', async () => {
    const userId = await member();
    await db().transaction((tx) => savePermission(tx, userId, { general: true, sensitive: false }));
    expect(await roxi({ action: 'add', kind: 'fact', title: 'Vendo pan en Masaya', topic: 'work', asked: false })).toMatchObject({ ok: true, saved: { private: false } });
    // By topic, by its own words whatever topic was given, and in a reminder.
    expect(await roxi({ action: 'add', kind: 'fact', title: 'Los martes', topic: 'health', asked: false })).toMatchObject({ error: 'ask_first' });
    expect(await roxi({ action: 'add', kind: 'fact', title: 'Soy diabética', topic: 'me', asked: false })).toMatchObject({ error: 'ask_first' });
    expect(await roxi({ action: 'add', kind: 'reminder', title: 'Tomar la pastilla', due: '2027-01-05T08:00', asked: false })).toMatchObject({ error: 'ask_first' });
    const [saved] = await listItems(db(), userId, 'fact');
    expect(saved).toMatchObject({ title: 'Vendo pan en Masaya', by: 'roxi', topic: 'work' });
  });

  it('with both, keeps health with the private things', async () => {
    const userId = await member();
    await db().transaction((tx) => savePermission(tx, userId, { general: true, sensitive: true }));
    expect(await roxi({ action: 'add', kind: 'fact', title: 'Soy diabética', asked: false })).toMatchObject({ ok: true, saved: { private: true } });
    expect(await listItems(db(), userId)).toHaveLength(0);
  });

  it('never keeps secrets, documents or violence, even when asked', async () => {
    const userId = await member();
    await db().transaction((tx) => savePermission(tx, userId, { general: true, sensitive: true }));
    expect(await roxi({ action: 'add', kind: 'fact', title: 'El pin de la tarjeta es 4821', asked: true })).toMatchObject({ ok: false, error: 'never_secret' });
    expect(await roxi({ action: 'add', kind: 'moment', title: 'Cédula 001-010190-0001A', asked: true })).toMatchObject({ ok: false, error: 'never_document' });
    expect(await roxi({ action: 'add', kind: 'fact', title: 'Mi esposo me golpea', asked: true })).toMatchObject({ ok: false, error: 'never_danger' });
    const kept = await addItem(db(), userId, fact('Vendo pan'));
    await expect(updateItem(db(), userId, kept.id, { body: { title: 'mi contraseña es gato' } })).rejects.toMatchObject({ messageKey: 'roxi.memory.error.never_secret' });
  });
});

describe('private things', () => {
  it('stay out of every list that did not ask for them', async () => {
    const userId = await member();
    await addItem(db(), userId, fact('Vendo pan', 'work'));
    await addItem(db(), userId, fact('Soy alérgica al maní'));
    expect((await listItems(db(), userId)).map((item) => item.title)).toEqual(['Vendo pan']);
    expect(await privateCount(db(), userId)).toBe(1);
    expect(await listItems(db(), userId, undefined, { withPrivate: true })).toHaveLength(2);
  });

  it('reach Roxi apart from the rest, and only their number once there is a PIN', async () => {
    const userId = await member();
    await addItem(db(), userId, fact('Soy alérgica al maní'));
    const open = await memoryForRoxi(db(), userId, '2026-12-24', 'America/Managua', { privateOpen: true });
    expect(open.remembered).toEqual([]);
    expect(open.private).toMatchObject([{ title: 'Soy alérgica al maní', topic: 'health' }]);
    const shut = await memoryForRoxi(db(), userId, '2026-12-24', 'America/Managua', { privateOpen: false });
    expect(JSON.stringify(shut)).not.toContain('maní');
    expect(shut.private_locked).toBe(1);
  });

  it('become private when a correction makes them so', async () => {
    const userId = await member();
    const kept = await addItem(db(), userId, fact('Vendo pan', 'work'));
    expect(await updateItem(db(), userId, kept.id, { body: { title: 'Soy diabética' } })).toMatchObject({ private: true, topic: 'health' });
  });

  it('open for ten minutes, on the phone where the PIN was entered', async () => {
    const userId = await member();
    const secret = await addItem(db(), userId, fact('Soy alérgica al maní'));
    const now = new Date('2026-12-24T10:00:00Z');
    await db().transaction((tx) => setPin(tx, userId, PHONE, '4821', now));
    const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
    expect((await memoryState(db(), userId, PHONE, later(9))).lock).toMatchObject({ hasPin: true, open: true });
    expect((await memoryState(db(), userId, PHONE, later(11))).lock.open).toBe(false);
    expect((await memoryState(db(), userId, OTHER_PHONE, later(1))).lock.open).toBe(false);
    expect((await memoryState(db(), userId, null, later(1))).lock.open).toBe(false);
    await expect(deleteItem(db(), userId, secret.id)).rejects.toMatchObject({ messageKey: 'roxi.memory.error.locked' });
    await expect(updateItem(db(), userId, secret.id, { private: false })).rejects.toMatchObject({ messageKey: 'roxi.memory.error.locked' });

    await expect(openWithPin(db(), userId, OTHER_PHONE, '4822', later(12))).rejects.toMatchObject({ messageKey: 'roxi.memory.error.pin_wrong' });
    await openWithPin(db(), userId, OTHER_PHONE, '4821', later(12));
    expect((await memoryState(db(), userId, OTHER_PHONE, later(13))).lock.open).toBe(true);
    await closePrivate(db(), userId);
    expect((await memoryState(db(), userId, OTHER_PHONE, later(13))).lock.open).toBe(false);
  });

  it('never store the PIN itself, and refuse the ones anybody would try', async () => {
    const userId = await member();
    for (const pin of ['1234', '1111', '987654']) await expect(setPin(db(), userId, PHONE, pin)).rejects.toMatchObject({ messageKey: 'roxi.memory.error.pin_easy' });
    for (const pin of ['12', '1234567', 'gato', undefined]) await expect(setPin(db(), userId, PHONE, pin)).rejects.toMatchObject({ messageKey: 'roxi.memory.error.pin_shape' });
    await setPin(db(), userId, PHONE, '4821');
    const [row] = await db().select().from(roxiMemorySettings).where(eq(roxiMemorySettings.userId, userId));
    expect(row!.pinHash).not.toContain('4821');
    // Setting a PIN answers nothing about remembering.
    expect((await memoryState(db(), userId, PHONE)).permission.answered).toBe(false);
  });

  it('let a forgotten PIN go only right after signing in, and say so', async () => {
    const userId = await member();
    await setPin(db(), userId, OTHER_PHONE, '4821');
    const old = new Date(Date.now() - (ROXI_MEMORY_RULES.forgotPinMinutes + 1) * 60_000);
    await expect(removePin(db(), userId, { sessionId: PHONE, createdAt: old })).rejects.toMatchObject({ messageKey: 'roxi.memory.error.sign_in_again' });
    await removePin(db(), userId, { sessionId: PHONE, createdAt: new Date() });
    expect((await memoryState(db(), userId, PHONE)).lock).toMatchObject({ hasPin: false, open: true });
    expect(JSON.stringify(await listNotifications(db(), userId))).toContain('roxi.notify.pin_removed');
  });

  it('are nobody else\u2019s', async () => {
    const owner = await member();
    const other = await member();
    const secret = await addItem(db(), owner, fact('Soy alérgica al maní'));
    await expect(deleteItem(db(), other, secret.id, { privateOpen: true })).rejects.toMatchObject({ code: 'not_found' });
  });
});

describe('forgetting', () => {
  const conversation = async (userId: string, conversationId: string, status: 'open' | 'metered') => {
    await db().insert(roxiConversations).values({ conversationId, userId, status });
  };

  it('takes everything, for this member only, and needs the PIN when there is one', async () => {
    const owner = await member();
    const other = await member();
    await addItem(db(), other, fact('Lo de otra persona'));
    await addItem(db(), owner, fact('Vendo pan'));
    await addItem(db(), owner, fact('Soy alérgica al maní'));
    await savePermission(db(), owner, { general: true, sensitive: true });
    await setPin(db(), owner, PHONE, '4821');
    for (const one of [owner, other]) await keepList(db(), one, () => ({ things: [{ what: 'Pan' }], often: { Pan: 3 } }));
    await expect(forgetEverything(db(), owner, OTHER_PHONE)).rejects.toMatchObject({ messageKey: 'roxi.memory.error.locked' });
    expect((await db().transaction((tx) => forgetEverything(tx, owner, PHONE))).items).toBe(2);
    expect(await db().select().from(roxiItems).where(eq(roxiItems.userId, owner))).toHaveLength(0);
    expect(await memoryState(db(), owner, PHONE)).toMatchObject({ permission: { answered: false }, lock: { hasPin: false } });
    expect(await listItems(db(), other)).toHaveLength(1);
    expect((await memberList(db(), owner)).list).toEqual({ things: [], often: {} });
    expect((await memberList(db(), other)).list.things).toHaveLength(1);
  });

  it('erases the written conversations at ElevenLabs, and tries again when it could not', async () => {
    const userId = await member();
    await conversation(userId, 'conv_already_gone', 'metered');
    await conversation(userId, 'conv_down_today', 'metered');
    await conversation(userId, 'conv_still_going', 'open');
    vi.stubEnv('ELEVENLABS_API_KEY', 'an-elevenlabs-key-long-enough');
    resetServerEnvCache();
    const asked: string[] = [];
    let down = true;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      asked.push(`${init.method} ${url.split('/').pop()}`);
      return url.endsWith('conv_already_gone') ? new Response(null, { status: 404 }) : new Response(null, { status: down ? 503 : 200 });
    });
    // Nobody asked yet: nothing is touched.
    expect(await eraseConversations(db())).toEqual({ erased: 0, waiting: 0 });
    await db().transaction((tx) => forgetEverything(tx, userId, PHONE));
    expect(await eraseConversations(db())).toEqual({ erased: 1, waiting: 1 });
    down = false;
    expect(await eraseConversations(db())).toEqual({ erased: 1, waiting: 0 });
    expect(asked).toEqual(['DELETE conv_already_gone', 'DELETE conv_down_today', 'DELETE conv_down_today']);
  });
});
