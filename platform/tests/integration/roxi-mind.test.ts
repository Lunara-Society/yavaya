import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { resetServerEnvCache } from '@/config/env';
import { MIND_RULES } from '@/config/business-rules';
import { closeDb, db } from '@/server/db/client';
import { auditEvents, roxiHelpDaily, roxiMind, roxiMindDays, users } from '@/server/db/schema';
import { grantRole } from '@/server/domains/access/authorize';
import { register } from '@/server/domains/identity/service';
import { addItem } from '@/server/domains/roxi/items';
import { savePermission } from '@/server/domains/roxi/memory';
import { mindDay, reserve, settle } from '@/server/domains/roxi/mind/budget';
import { forgetMindKey, mindLine, mindState, openMind, saveMindKey } from '@/server/domains/roxi/mind/key';
import { writtenAnswer } from '@/server/domains/whatsapp/written';
import { RATE_LIMITS } from '@/server/security/rate-limit';
import { resetTransactionalData } from '../helpers/database';

/**
 * Roxi's brain (docs/roxi/BRAIN.md) against a stand-in for the provider: who may give it its key, that the free day is
 * never passed, when she thinks and when she does not, and what leaves Yavaya. Nothing is asked of a real AI here.
 */
const session = { user: { userId: '', status: 'active' }, sessionId: '00000000-0000-4000-8000-000000000001', createdAt: new Date() };
let signedIn: typeof session | null = null;
vi.mock('@/server/auth/context', async (original) => ({ ...(await original<object>()), currentSession: async () => signedIn }));
vi.mock('@/i18n/server', async () => { const { createTranslator } = await import('@/i18n'); return { getTranslator: async () => ({ locale: 'es', t: createTranslator('es') }) }; });

const context = { networkHash: null, addressHash: 'roxi-mind-test', deviceFingerprint: null, userAgent: 'vitest' };
const ACCOUNT = '023e105f4ecef8ad9ca31a8372d0c353';
const KEY = 'cfut_abcdefghijklmnopqrstuvwxyz0123456789';
const PHOTO = `data:image/jpeg;base64,/9j/${'A'.repeat(400)}`;

type Asked = { messages: Array<{ role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }> };
let asked: Asked[] = [];
/** What the stand-in says next. */
let says: string | Response = 'Hola.';
const stands = async (_url: string | URL | Request, init?: RequestInit) => {
  asked.push(JSON.parse(String(init?.body)) as Asked);
  return says instanceof Response ? says.clone() : Response.json({ choices: [{ message: { content: says } }], usage: { prompt_tokens: 1100, completion_tokens: 90 } });
};
const provider = vi.fn(stands);
const USED = 13;
const text = (at = -1): string => JSON.stringify(asked.at(at)?.messages);

async function person(admin = false) {
  const { userId } = await register(db(), { email: `mind-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Rosario Prueba', locale: 'es', acceptedTerms: true }, context);
  const [row] = await db().update(users).set({ status: 'active' }).where(eq(users.id, userId)).returning({ email: users.email });
  if (admin) await grantRole(db(), { userId, roleKey: 'admin', grantedBy: null });
  return { who: { userId, status: 'active' }, email: row!.email };
}
let founder: { userId: string; status: string };
async function withBrain() {
  says = 'Azul';
  await saveMindKey(db(), founder, { account: ACCOUNT, key: KEY }, provider as unknown as typeof fetch);
  await db().delete(roxiMindDays);
  asked = [];
  says = 'Hola.';
}
type Said = { ok: boolean; lines: string[]; thought?: true; as?: string; links: Array<{ href: string }>; chips: string[]; sum?: unknown; guide?: { title: string }; phones?: unknown[]; everywhere?: string[] };
async function write(messages: unknown, more: Record<string, unknown> = {}): Promise<Said & { status: number }> {
  const { POST } = await import('@/app/api/roxi/write/route');
  const response = await POST(new Request('https://yavaya.lat/api/roxi/write', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://yavaya.lat', 'x-forwarded-host': 'yavaya.lat', 'accept-language': 'es' }, body: JSON.stringify({ messages, timeZone: 'America/Managua', ...more }) }));
  return { ...((await response.json()) as Said), status: response.status };
}
const today = async () => (await db().select().from(roxiMindDays).where(eq(roxiMindDays.day, mindDay(new Date()))))[0];

beforeEach(async () => {
  await resetTransactionalData();
  await db().delete(roxiMindDays);
  signedIn = null;
  asked = [];
  says = 'Hola.';
  provider.mockReset().mockImplementation(stands);
  vi.stubEnv('ROXI_KEY', 'a'.repeat(64));
  vi.stubGlobal('fetch', provider);
  const { who, email } = await person(true);
  founder = who;
  vi.stubEnv('PRIMARY_ADMIN_EMAIL', email);
  resetServerEnvCache();
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); resetServerEnvCache(); });
afterAll(closeDb);

describe('the key', () => {
  it('is kept sealed, once the AI answered with it, and only the founder may give it', async () => {
    says = 'Azul';
    const { who: other } = await person(true);
    await expect(saveMindKey(db(), other, { account: ACCOUNT, key: KEY }, provider as unknown as typeof fetch)).rejects.toMatchObject({ code: 'not_found' });
    expect(await mindLine(db())).toBeNull();
    expect(await saveMindKey(db(), founder, { account: ACCOUNT, key: KEY }, provider as unknown as typeof fetch)).toEqual({ said: 'Azul' });
    const [row] = await db().select().from(roxiMind);
    expect(row!.keySealed).not.toContain(KEY);
    expect(await mindState(db())).toMatchObject({ canSave: true, saved: { account: '…c353', open: true, readable: true } });
    expect(JSON.stringify(await mindState(db()))).not.toContain(KEY);
    expect((await mindLine(db()))?.key).toBe(KEY);
    expect((await db().select().from(auditEvents)).map(({ action }) => action)).toContain('roxi_mind.key_saved');
  });
  it('that the provider does not take is not kept; one that comes when the free day is over is', async () => {
    says = new Response('', { status: 401 });
    await expect(saveMindKey(db(), founder, { account: ACCOUNT, key: KEY }, provider as unknown as typeof fetch)).rejects.toMatchObject({ messageKey: 'mind.error.refused' });
    await expect(saveMindKey(db(), founder, { account: 'mi cuenta', key: KEY }, provider as unknown as typeof fetch)).rejects.toMatchObject({ messageKey: 'mind.error.account' });
    expect(await mindLine(db())).toBeNull();
    says = new Response('{"errors":[{"code":3036}]}', { status: 429 });
    await saveMindKey(db(), founder, { account: ACCOUNT, key: KEY }, provider as unknown as typeof fetch);
    expect(await mindLine(db())).not.toBeNull();
  });
  it('can rest, and can be deleted', async () => {
    await withBrain();
    await openMind(db(), founder, false);
    expect(await mindLine(db())).toBeNull();
    await write(['explicame que es una fraccion']);
    expect(asked).toHaveLength(0);
    await openMind(db(), founder, true);
    expect(await mindLine(db())).not.toBeNull();
    await forgetMindKey(db(), founder);
    expect(await db().select().from(roxiMind)).toHaveLength(0);
  });
});

describe('the free day', () => {
  it('is never passed, even by many questions at the same moment', async () => {
    const taken = await Promise.all(Array.from({ length: 40 }, () => reserve(db(), 300)));
    const most = Math.floor(MIND_RULES.stopAtNeurons / 300);
    expect(taken.filter(Boolean)).toHaveLength(most);
    expect((await today())!.neurons).toBe(most * 300);
    expect(MIND_RULES.stopAtNeurons).toBeLessThan(MIND_RULES.freeNeuronsPerDay);
    // What was not used is given back, and somebody else can ask.
    await settle(db(), { day: mindDay(new Date()), reserved: 300, used: 13, answered: true });
    expect(await reserve(db(), 280)).toBe(true);
  });
  it('counts what each answer really used', async () => {
    await withBrain();
    await write(['explicame que es una fraccion']);
    expect(await today()).toMatchObject({ neurons: USED, answers: 1, failures: 0 });
  });
  it('when it is over she says so, asks nothing, and goes on with the rest', async () => {
    await withBrain();
    await db().insert(roxiMindDays).values({ day: mindDay(new Date()), neurons: MIND_RULES.stopAtNeurons });
    const said = await write(['xq zzz wrt']);
    expect(said.lines[0]).toContain('por hoy ya pensé');
    expect(said.chips.length).toBeGreaterThan(2);
    // The guide is still there for whoever asks about homework.
    expect((await write(['ayuda con la tarea de matematicas'])).guide).toBeDefined();
    expect((await write(['cuánto es el 15% de 800'])).lines[0]).toContain('120');
    expect(asked).toHaveLength(0);
  });
  it('that the provider closes is closed here too', async () => {
    await withBrain();
    says = new Response('{"errors":[{"code":3036}]}', { status: 429 });
    expect((await write(['xq zzz wrt'])).lines[0]).toContain('por hoy ya pensé');
    await write(['zzz qqq']);
    expect(asked).toHaveLength(1);
  });
  it('nobody uses up everybody’s day', async () => {
    await withBrain();
    vi.spyOn(RATE_LIMITS.roxiMindNetwork as { limit: number }, 'limit', 'get').mockReturnValue(1);
    await write(['explicame que es una fraccion']);
    await write(['explicame que es una fraccion otra vez']);
    expect(asked).toHaveLength(1);
    vi.restoreAllMocks();
  });
});

describe('when she thinks', () => {
  beforeEach(withBrain);

  it('the exact part answers first: a sum, a paper, a danger and the health of somebody never get to the brain', async () => {
    for (const sentence of ['cuánto es el 15% de 800', 'cuánto cuesta el pasaporte', 'recuérdame pagar la luz mañana a las 5', 'mi esposo me golpea', 'qué pastilla tomo para el dolor de cabeza', 'va a llover hoy']) await write([sentence]);
    expect(asked).toHaveLength(0);
  });
  it('answers what she did not understand, and says who wrote it', async () => {
    says = 'Porque el aire reparte más la luz azul.\n- Así se ve de día.';
    const said = await write(['por que el cielo es azul']);
    expect(said).toMatchObject({ thought: true, lines: ['Porque el aire reparte más la luz azul.', '- Así se ve de día.'] });
    expect((await db().select().from(roxiHelpDaily)).map(({ event }) => event)).toEqual(['written_thought']);
  });
  it('does the homework with them instead of listing the steps, and leaves the guide at hand', async () => {
    says = 'Una fracción es una parte de algo entero.';
    const said = await write(['ayudame con la tarea de fracciones']);
    expect(said.lines).toEqual(['Una fracción es una parte de algo entero.']);
    expect(said.links[0]!.href).toContain('/roxi/guias/homework');
  });
  it('what is a sum goes back to the exact part, with what it understood said back', async () => {
    says = 'HACER: ¿cuánto es el 15% de 800?';
    const said = await write(['hermana xq a eso de 800 le sacan quince de cada cien, cuanto es']);
    expect(said.as).toBe('¿cuánto es el 15% de 800?');
    expect(said.lines[0]).toContain('120');
    expect(said.thought).toBeUndefined();
  });
  it('that hands over what the exact part does not do is asked once more, and does it itself', async () => {
    let first = true;
    provider.mockImplementation(async (_url, init) => { asked.push(JSON.parse(String(init?.body)) as Asked); const content = first ? 'HACER: escribir un ensayo de la independencia' : 'La independencia fue en 1821.'; first = false; return Response.json({ choices: [{ message: { content } }], usage: { prompt_tokens: 1100, completion_tokens: 90 } }); });
    const said = await write(['hazme el ensayo completo de la independencia para entregarlo']);
    expect(said).toMatchObject({ thought: true, lines: ['La independencia fue en 1821.'] });
    expect(asked).toHaveLength(2);
    expect(text(0)).toContain('TU PARTE EXACTA');
    expect(text(1)).not.toContain('TU PARTE EXACTA');
  });
  it('from then on that message counts as what was understood', async () => {
    const said = await write([{ text: 'q no se me vaya lo de la luz manana a las cinco de la tarde porfa', as: 'recuérdame pagar la luz mañana a las 5 de la tarde' }, 'sí']);
    expect(said.lines.join(' ')).toMatch(/luz/);
    expect(asked).toHaveLength(0);
  });
  it('a life at risk that no rule heard gets the numbers, and not a talk', async () => {
    says = 'HACER: vida en riesgo';
    const said = await write(['todos estarían mejor si yo no despierto mañana xq zz']);
    expect(said.lines[0]).toContain('importa mucho');
    expect(said.everywhere ?? said.phones).toBeDefined();
  });
  it('goes on with what it was saying: "¿y por qué?" is about that', async () => {
    says = 'Porque sí te quiere.';
    await write([{ text: 'cuentame de las estrellas', said: 'Son soles que están lejos.' }, 'y cual esta mas cerca']);
    expect(text()).toContain('Son soles que están lejos.');
    expect(asked[0]!.messages.map(({ role }) => role)).toEqual(['system', 'user', 'assistant', 'user']);
  });
  it('without an answer she is the one of always', async () => {
    says = new Response('', { status: 500 });
    const said = await write(['xq zzz wrt']);
    expect(said.lines[0]).toContain('No te entendí');
    expect(await today()).toMatchObject({ neurons: 0, failures: 1 });
  });
  it('looks at a photo, keeps none, and takes nothing that is not one', async () => {
    says = 'Es un recibo de luz de 850 córdobas.';
    const said = await write(['¿qué dice?'], { photo: PHOTO });
    expect(said).toMatchObject({ thought: true, lines: ['Es un recibo de luz de 850 córdobas.'] });
    expect(text()).toContain('/9j/');
    await write(['¿qué dice?'], { photo: 'data:text/html;base64,PHNjcmlwdD4=' });
    expect(text(1) ?? '').not.toContain('text/html');
    expect((await write(['x'], { photo: `data:image/jpeg;base64,/9j/${'A'.repeat(1_100_000)}` })).status).toBe(413);
  });
  it('on WhatsApp too', async () => {
    says = 'Porque el aire reparte más la luz azul.';
    const now = new Date();
    const said = await writtenAnswer(db(), { chat: 'one', earlier: [], latest: [{ direction: 'in', kind: 'text', text: 'por que el cielo es azul', at: now }], country: null, now });
    expect(said?.text).toContain('la luz azul');
    expect(said?.text).toContain('inteligencia artificial');
  });
});

describe('what leaves Yavaya', () => {
  beforeEach(async () => { await withBrain(); });
  const signIn = async () => { const { who, email } = await person(); signedIn = { ...session, user: who }; return { ...who, email }; };

  it('never a name, an address or a session', async () => {
    const { userId, email } = await signIn();
    await write(['por que el cielo es azul']);
    for (const mine of [userId, email, 'Rosario', session.sessionId]) expect(text()).not.toContain(mine);
  });
  it('what she remembers goes only with permission, and never what is private or delicate', async () => {
    const { userId } = await signIn();
    for (const [title, hidden] of [['Mi hija se llama Sofía', false], ['Tengo diabetes', false], ['Mi secreto', true]] as const) await addItem(db(), userId, { kind: 'fact', body: { title }, private: hidden });
    await write(['por que el cielo es azul']);
    expect(text()).not.toContain('Sofía');
    await db().transaction((tx) => savePermission(tx, userId, { general: true, sensitive: true }));
    await write(['por que el cielo es azul']);
    expect(text()).toContain('Sofía');
    expect(text()).not.toContain('diabetes');
    expect(text()).not.toContain('Mi secreto');
  });
});
