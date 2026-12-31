import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { SCHOOL_RULES } from '@/config/business-rules';
import { resetServerEnvCache } from '@/config/env';
import { closeDb, db } from '@/server/db/client';
import { auditEvents, connectKeys, roxiLessons, userRoles, users } from '@/server/db/schema';
import { grantRole, type AuthContext } from '@/server/domains/access/authorize';
import { callerOf, type Caller } from '@/server/domains/connect/caller';
import { ask } from '@/server/domains/connect/http';
import { createKey, listKeys } from '@/server/domains/connect/keys';
import { answerMcp } from '@/server/domains/connect/mcp';
import { TEACH_TOOLS } from '@/server/domains/connect/teach';
import { TOOLS, toolNamed, toolsFor } from '@/server/domains/connect/tools';
import { register } from '@/server/domains/identity/service';
import { classNow, closeClass, openClass, privateWords, schoolUpkeep } from '@/server/domains/roxi/school/class';
import { OURS } from '@/server/domains/roxi/school/ours';
import { lessons, publishLessons, removeLesson, whatSheWasTaught } from '@/server/domains/roxi/school/store';
import { answer } from '@/server/domains/roxi/writing/answer';
import { resetTransactionalData } from '../helpers/database';

/** The founder's own AI teaches Roxi by a door that closes (docs/roxi/SCHOOL.md). */
const context = { networkHash: null, addressHash: 'connect-teach', deviceFingerprint: null, userAgent: 'vitest' };
const bearer = (token: string) => new Headers({ authorization: `Bearer ${token}` });
const lesson = {
  kind: 'answer', slug: 'fotos-con-el-telefono', title: 'Tomar buenas fotos con el teléfono', group: 'phone',
  asks: ['cómo tomo buenas fotos con el celular', 'mis fotos salen oscuras', 'trucos para fotos con el teléfono', 'por qué salen borrosas mis fotos', 'cómo tomar fotos bonitas'],
  lines: ['Casi todo está en la luz y en tener quieto el teléfono.'], steps: ['Limpia el lente con un trapo suave.', 'Ponte cerca de una ventana.'],
};

async function person(name = 'Prueba', email = `teach-${crypto.randomUUID()}@example.com`): Promise<{ userId: string; email: string }> {
  const { userId } = await register(db(), { email, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  return { userId, email };
}
async function founder(): Promise<AuthContext> {
  const { userId, email } = await person('Kasimir Quintanilla', `kasimir.q-${crypto.randomUUID().slice(0, 8)}@example.com`);
  await grantRole(db(), { userId, roleKey: 'admin', grantedBy: null });
  vi.stubEnv('PRIMARY_ADMIN_EMAIL', email);
  resetServerEnvCache();
  return { userId, status: 'active' };
}
const speak = async (caller: Caller, method: string, params: Record<string, unknown> = {}) => (await answerMcp({ jsonrpc: '2.0', id: 1, method, params }, new Headers(), (name, args) => ask(caller, name, args), toolsFor(caller))).body as { result?: Record<string, unknown>; error?: { message: string } };
const said = async (...texts: string[]) => (await answer(db(), texts.map((text) => ({ text })), { locale: 'es', today: new Date('2026-12-26T00:00:00Z'), place: 'web' }, { locale: 'es', place: 'web', now: new Date('2026-12-26T15:00:00Z'), timeZone: 'America/Managua' }, { network: 'network:test' }));

beforeEach(async () => { await resetTransactionalData(); await db().delete(roxiLessons); });
afterEach(() => { vi.unstubAllEnvs(); resetServerEnvCache(); });
afterAll(closeDb);

describe('the class', () => {
  it('is opened by the founder and by nobody else', async () => {
    await founder();
    const { userId } = await person();
    await grantRole(db(), { userId, roleKey: 'admin', grantedBy: null });
    for (const who of [null, { userId, status: 'active' as const }]) await expect(openClass(db(), who)).rejects.toMatchObject({ code: 'not_found' });
    // Even written into another person's key by hand, it opens nothing.
    const key = await createKey(db(), { userId, name: 'x', mine: false });
    await db().update(connectKeys).set({ scopes: ['search', 'teach'] }).where(eq(connectKeys.userId, userId));
    const caller = (await callerOf(db(), bearer(key)))!;
    expect(caller.scopes).toEqual(['search']);
    expect(toolNamed('teach_lessons', caller)).toBeUndefined();
    await expect(ask(caller, 'teach_lessons', { lessons: [lesson] })).rejects.toThrow('Unknown tool');
    expect(JSON.stringify([(await speak(caller, 'tools/list')).result, (await speak(caller, 'initialize')).result])).not.toMatch(/teach/i);
    expect(await lessons(db())).toEqual([]);
  });

  it('gives a key that teaches, and that sees nothing of him nor of anybody', async () => {
    const him = await founder();
    const caller = (await callerOf(db(), bearer(await openClass(db(), him))))!;
    expect(caller.scopes).toEqual(['teach']);
    expect(toolsFor(caller)).toBe(TEACH_TOOLS);
    for (const { name } of TOOLS) await expect(ask(caller, name, {}), name).rejects.toThrow('Unknown tool');
    expect((await speak(caller, 'initialize')).result!.instructions).toContain('teach_start');
    const listed = (await speak(caller, 'tools/list')).result!.tools as Array<{ name: string; annotations: { readOnlyHint: boolean; destructiveHint: boolean } }>;
    expect(listed.filter(({ annotations }) => !annotations.readOnlyHint).map(({ name }) => name)).toEqual(['teach_lessons', 'teach_abilities', 'teach_hold', 'teach_finish']);
    expect(listed.some(({ annotations }) => annotations.destructiveHint)).toBe(false);
    // Neither his name nor his mail is in anything that a teacher can ask for.
    const all = JSON.stringify([await ask(caller, 'teach_start', {}), await ask(caller, 'teach_list', {}), await ask(caller, 'teach_try', { messages: ['mis anuncios'] }), await ask(caller, 'teach_try', { messages: ['quién me debe'] })]);
    expect(all).not.toMatch(/kasimir|quintanilla/i);
    // It is not among the keys of his that he manages with the rest.
    expect(await listKeys(db(), him.userId)).toEqual([]);
  });

  it('ends when he closes it, when the teacher is done, by itself, and with his role', async () => {
    const him = await founder();
    let key = await openClass(db(), him);
    expect(await classNow(db(), him.userId)).toMatchObject({ lastUsedAt: null });
    expect(await closeClass(db(), him.userId, 'founder')).toBe(true);
    expect(await callerOf(db(), bearer(key))).toBeNull();
    expect(await db().select().from(connectKeys)).toEqual([]);

    key = await openClass(db(), him);
    expect(await ask((await callerOf(db(), bearer(key)))!, 'teach_finish', {})).toMatchObject({ closed: true });
    expect(await callerOf(db(), bearer(key))).toBeNull();
    expect(await classNow(db(), him.userId)).toBeNull();

    key = await openClass(db(), him);
    const later = new Date(Date.now() + SCHOOL_RULES.openDays * 86_400_000 + 1000);
    expect(await callerOf(db(), bearer(key), later)).toBeNull();
    expect(await schoolUpkeep(db(), later)).toBe(1);

    const [first, second] = [await openClass(db(), him), await openClass(db(), him)];
    expect(await callerOf(db(), bearer(first))).toBeNull();
    expect(await callerOf(db(), bearer(second))).not.toBeNull();
    await db().delete(userRoles).where(eq(userRoles.userId, him.userId));
    expect((await callerOf(db(), bearer(second)))!.scopes).toEqual([]);
    const actions = (await db().select({ action: auditEvents.action }).from(auditEvents)).map(({ action }) => action);
    expect(actions).toEqual(expect.arrayContaining(['roxi.class_opened', 'roxi.class_closed']));
  });

  it('also lets in the assistants of his studio, only while it is open', async () => {
    const him = await founder();
    const key = await createKey(db(), { userId: him.userId, name: 'ChatGPT', mine: true, studio: true });
    const now = async () => (await callerOf(db(), bearer(key)))!;
    expect((await now()).scopes).not.toContain('teach');
    await openClass(db(), him);
    expect(toolNamed('teach_lessons', await now())).toBeDefined();
    expect(toolNamed('search_listings', await now())).toBeDefined();
    await closeClass(db(), him.userId, 'founder');
    expect(toolNamed('teach_lessons', await now())).toBeUndefined();
  });
});

describe('what comes in', () => {
  it('is used with everybody the moment that it comes in, and is gone when he deletes it', async () => {
    const him = await founder();
    const caller = (await callerOf(db(), bearer(await openClass(db(), him))))!;
    expect(await ask(caller, 'teach_try', { messages: ['mis fotos salen oscuras'] })).toMatchObject({ with: 'nothing' });
    expect(await ask(caller, 'teach_lessons', { lessons: [lesson] })).toEqual({ results: [{ slug: lesson.slug, kept: true, state: 'on', look: [], left_out: [] }] });
    expect(await ask(caller, 'teach_try', { messages: ['mis fotos salen oscuras'] })).toMatchObject({ with: 'lesson', slug: lesson.slug, answer: expect.stringContaining('Limpia el lente') });
    expect((await whatSheWasTaught(db())).lessons).toHaveLength(OURS.length + 1);

    const { userId } = await person();
    await expect(publishLessons(db(), { userId, status: 'active' })).rejects.toMatchObject({ code: 'not_found' });
    await expect(publishLessons(db(), null)).rejects.toMatchObject({ code: 'not_found' });
    expect(await publishLessons(db(), him)).toBe(0);
    const told = await said('mis fotos salen oscuras');
    expect(told).toMatchObject({ taught: true, say: null, reply: { guide: { title: lesson.title, steps: lesson.steps }, small: expect.stringContaining('un programa, no una persona') } });
    const [row] = await lessons(db());
    expect(row).toMatchObject({ state: 'on', uses: 1 });

    // The teacher puts a mistake right with the same name, and she says it the new way at once. What comes in stays written.
    expect(await ask(caller, 'teach_lessons', { lessons: [{ ...lesson, lines: ['Otra cosa distinta.'] }] })).toMatchObject({ results: [{ kept: true, state: 'on' }] });
    expect(JSON.stringify((await said('mis fotos salen oscuras')).reply)).toContain('Otra cosa distinta.');
    expect(await lessons(db())).toHaveLength(1);
    expect((await db().select({ action: auditEvents.action }).from(auditEvents)).filter(({ action }) => action === 'roxi.lessons_published')).toHaveLength(2);

    await expect(removeLesson(db(), { userId, status: 'active' }, row!.id)).rejects.toMatchObject({ code: 'not_found' });
    await removeLesson(db(), him, row!.id);
    expect((await said('mis fotos salen oscuras')).taught).toBeUndefined();
    expect(await db().select().from(roxiLessons)).toEqual([]);
  });

  it('is refused with the reason when it has something of his, and is not kept', async () => {
    const him = await founder();
    expect(await privateWords(db(), him.userId)).toEqual(expect.arrayContaining(['kasimir', 'quintanilla']));
    const caller = (await callerOf(db(), bearer(await openClass(db(), him))))!;
    const { results } = (await ask(caller, 'teach_lessons', { lessons: [{ ...lesson, lines: ['Como dice Kasimir, la luz lo es todo.'] }, { ...lesson, slug: 'dos', asks: ['a', 'b'] }].slice(0, 1) })) as { results: Array<{ kept: boolean; why: string[] }> };
    expect(results[0]).toMatchObject({ kept: false });
    // Without saying which word it was.
    expect(JSON.stringify(results)).not.toMatch(/kasimir/i);
    // One with a mistake in its shape is told so by itself, and the good one that came with it goes in.
    expect(await ask(caller, 'teach_lessons', { lessons: [{ ...lesson, slug: 'mala', asks: ['a', 'b'] }, { ...lesson, slug: 'buena' }] })).toMatchObject({ results: [{ slug: 'mala', kept: false, why: expect.arrayContaining([expect.stringContaining('asks')]) }, { slug: 'buena', kept: true }] });
    await db().delete(roxiLessons);
    await expect(ask(caller, 'teach_lessons', { lessons: [{ ...lesson, slug: OURS[0]!.slug }] })).resolves.toMatchObject({ results: [{ kept: false }] });
    expect(await ask(caller, 'teach_abilities', { abilities: [{ name: 'Comparar vuelos', what: 'Busca vuelos en varias páginas y hace una tabla.', needs: ['internet'] }, { name: 'Leer el correo', what: 'Lee el correo de Quintanilla y lo resume.', needs: ['account'] }] })).toMatchObject({ results: [{ kept: true }, { kept: false }] });
    expect(await db().select().from(roxiLessons)).toHaveLength(1);
    expect(await ask(caller, 'teach_list', {})).toEqual({ lessons: [], abilities: ['Comparar vuelos'] });
  });

  it('keeps an ability once, whatever it is called, and lets the same one be put right', async () => {
    const him = await founder();
    const caller = (await callerOf(db(), bearer(await openClass(db(), him))))!;
    const hand = async (name: string, what: string) => ((await ask(caller, 'teach_abilities', { abilities: [{ name, what, needs: ['internet'] }] })) as { results: Array<{ kept: boolean; why?: string[] }> }).results[0]!;
    expect(await hand('Comparar vuelos en internet', 'Busca vuelos en varias páginas y hace una tabla.')).toMatchObject({ kept: true });
    // What needs only words is not an ability: she can do it.
    expect(await ask(caller, 'teach_abilities', { abilities: [{ name: 'Escribir poemas', what: 'Escribe poemas para cualquier día.', needs: ['words'] }] })).toMatchObject({ results: [{ kept: false, why: [expect.stringContaining('teach_lessons')] }] });
    expect(await hand('Comparar los vuelos por internet', 'Otra manera de decirlo.')).toMatchObject({ kept: false, why: [expect.stringContaining('Comparar vuelos en internet')] });
    expect(await hand('Tabla de viajes en avión', 'Busca vuelos en varias páginas y hace una tabla.')).toMatchObject({ kept: false, why: [expect.stringContaining('Comparar vuelos en internet')] });
    expect(await hand('Comparar vuelos en internet', 'Busca vuelos en varias páginas, con maleta, y hace una tabla.')).toMatchObject({ kept: true });
    expect(await hand('Comparar hoteles en internet', 'Busca dónde dormir y lee las opiniones.')).toMatchObject({ kept: true });
    expect(await ask(caller, 'teach_list', {})).toMatchObject({ abilities: ['Comparar hoteles en internet', 'Comparar vuelos en internet'] });
  });

  it('is read back whole by whoever reads it for him, who may take one back', async () => {
    const him = await founder();
    const caller = (await callerOf(db(), bearer(await openClass(db(), him))))!;
    await ask(caller, 'teach_lessons', { lessons: [lesson] });
    await ask(caller, 'teach_abilities', { abilities: [{ name: 'Comparar vuelos', what: 'Busca vuelos en varias páginas y hace una tabla.', needs: ['internet'], how: '1. Abre tres buscadores.' }] });
    expect(await ask(caller, 'teach_read', { what: 'published' })).toMatchObject({ total: 1, lessons: [{ slug: lesson.slug, state: 'on', lines: lesson.lines, asks: lesson.asks }] });
    expect(await ask(caller, 'teach_read', { what: 'abilities' })).toEqual({ total: 1, abilities: [{ name: 'Comparar vuelos', what: 'Busca vuelos en varias páginas y hace una tabla.', needs: ['internet'], how: '1. Abre tres buscadores.' }] });
    expect(await ask(caller, 'teach_read', { what: 'published', from: 40 })).toEqual({ total: 1, lessons: [] });

    expect(await ask(caller, 'teach_hold', { slugs: [lesson.slug, 'no-existe'] })).toEqual({ held: [lesson.slug], not_held: ['no-existe'] });
    expect((await said('mis fotos salen oscuras')).taught).toBeUndefined();
    expect(await publishLessons(db(), him)).toBe(0);
    expect(await ask(caller, 'teach_list', {})).toMatchObject({ lessons: [{ state: 'look', look: ['held'] }] });
    // Handed in again and put right, she uses it again.
    await ask(caller, 'teach_lessons', { lessons: [lesson] });
    expect(await said('mis fotos salen oscuras')).toMatchObject({ taught: true });
    expect(await ask(caller, 'teach_read', { what: 'published' })).toMatchObject({ total: 1, lessons: [{ state: 'on' }] });
  });

  it('says what it touches when a rule cannot know, and gives the source with it', async () => {
    const him = await founder();
    const caller = (await callerOf(db(), bearer(await openClass(db(), him))))!;
    const priced = { ...lesson, lines: ['Un lente cuesta C$300.'], sources: [{ name: 'Una tienda', url: 'https://example.com/lentes' }], read: '2026-12-20' };
    expect(await ask(caller, 'teach_lessons', { lessons: [priced] })).toMatchObject({ results: [{ kept: true, state: 'on', look: ['link', 'facts'] }] });
    expect((await said('mis fotos salen oscuras')).reply.links).toEqual([{ label: 'Una tienda', href: 'https://example.com/lentes' }]);
  });
});

describe('Roxi with what she was taught', () => {
  it('goes through a whole recipe, without a brain and without an account', async () => {
    const asks = 'qué le escribo a un cliente que no contesta';
    expect(await said(asks)).toMatchObject({ taught: true, reply: { lines: [expect.stringContaining('3 preguntas'), '¿Cómo se llama el cliente?'] } });
    expect(await said(asks, 'Marta', 'vendo una cama')).toMatchObject({ taught: true, reply: { chips: ['Saltar esta'] } });
    expect((await said(asks, 'Marta', 'la cama', 'Saltar esta')).reply.made).toContain('Hola, Marta');
    // The answers were for the recipe: "vendo una cama" begins no ad afterwards.
    expect((await said(asks, 'Marta', 'vendo una cama', 'no', 'gracias')).say).toMatchObject({ do: 'words', key: 'thanks' });
  });

  it('asks which one when it is near, and still answers what she did before', async () => {
    const { reply, say } = await said('que publico hoy en mis estados');
    expect(reply.chips).toContain('Estados de WhatsApp para toda la semana');
    expect(say).toMatchObject({ do: 'choose' });
    // In doubt between two things of hers, it is one more to choose from.
    expect((await said('mañana me toca hablar en clase')).reply.chips[0]).toBe('Guion para exponer en clase');
    // None of the words of the lesson, or hardly one, and it is clear what they mean (writing/meaning.ts).
    for (const text of ['mañana tengo que exponer sobre el agua', 'qué escribo en mi negocio de instagram para que me conozcan']) expect(await said(text), text).toMatchObject({ taught: true });
    // Her own answer stays, and what she was taught goes under it.
    const own = await said('quiero grabar algo de lo que hago para subirlo');
    expect(own).toMatchObject({ say: { do: 'guide' }, reply: { asks: '¿O buscabas alguna de estas?' } });
    expect(own.reply.chips[0]).toBe('Guion de un video corto para vender');
    // Somebody who tells of their body goes to who can help, whatever it sounded like.
    expect((await said('tengo un bulto en el seno')).say).toMatchObject({ do: 'words', key: 'health' });
    expect((await said('me despidieron, ¿cuánto me toca?')).taught).toBeUndefined();
    expect((await said('mi esposo me golpea')).say).toMatchObject({ do: 'danger' });
  });
});
