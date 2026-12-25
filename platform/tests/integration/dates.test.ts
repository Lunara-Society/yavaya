import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { EXPIRY_RULES } from '@/config/business-rules';
import { resetServerEnvCache } from '@/config/env';
import { closeDb, db } from '@/server/db/client';
import { locations, notifications, roxiItems, userProfiles } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { addItem, askedAbout, deliverDueReminders, listItems, privateCount, toAskAbout } from '@/server/domains/roxi/items';
import { helloFor } from '@/server/domains/roxi/writing/hello';
import { reply } from '@/server/domains/roxi/writing/reply';
import { talk } from '@/server/domains/roxi/writing/talk';
import { resetTransactionalData } from '../helpers/database';

/** Dates that she remembers by herself (docs/roxi/DATES.md). */
const context = { networkHash: null, addressHash: 'dates-test', deviceFingerprint: null, userAgent: 'vitest' };
/** Ten in the morning in Managua. */
const NOW = new Date('2026-12-28T16:00:00Z');
const HOUR = 3_600_000;
const later = (hours: number) => new Date(NOW.getTime() + hours * HOUR);

async function member(): Promise<string> {
  const { userId } = await register(db(), { email: `dates-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Ana López', locale: 'es', acceptedTerms: true }, context);
  const [row] = await db().select({ id: locations.id }).from(locations).where(eq(locations.code, 'ca.ni.mn.managua'));
  await db().insert(userProfiles).values({ userId, locationId: row!.id }).onConflictDoUpdate({ target: userProfiles.userId, set: { locationId: row!.id } });
  await db().delete(notifications);
  return userId;
}
const write = (userId: string | null, turns: string[], more: { now?: Date; went?: string } = {}) => {
  const now = more.now ?? NOW;
  const today = new Date(`${now.toLocaleDateString('en-CA', { timeZone: 'America/Managua' })}T00:00:00Z`);
  return reply(db(), talk(turns, { locale: 'es', today, place: 'web', country: 'ni', ...(more.went === undefined ? {} : { went: more.went }) }), { locale: 'es', place: 'web', now, timeZone: 'America/Managua', ...(userId ? { member: { userId, sessionId: crypto.randomUUID() } } : {}) });
};
const news = async (userId: string) => (await db().select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.category, 'roxi'))).orderBy(notifications.createdAt)).map(({ type }) => type);

beforeEach(async () => { process.env.ROXI_KEY = 'dates-test-key-with-more-than-32-letters-01'; resetServerEnvCache(); await resetTransactionalData(); });
afterAll(async () => { delete process.env.ROXI_KEY; resetServerEnvCache(); await closeDb(); });

describe('a paper that runs out', () => {
  it('is said back, kept with a yes, and told two months and a week before', async () => {
    const ana = await member();
    const said = 'mi cédula se vence el 1 de junio de 2027';
    const asked = await write(ana, [said]);
    expect(asked.lines).toEqual(['Tu cédula se vence el 1 de junio de 2027.', '¿Te aviso 2 meses antes y una semana antes?']);
    expect(await listItems(db(), ana, 'paper')).toEqual([]);
    const kept = await write(ana, [said, 'Sí']);
    expect(kept.lines).toEqual(['Listo. Te aviso 2 meses antes y una semana antes.']);
    expect(kept.alert).toBe(true);
    expect(kept.links[0]!.href).toBe('/roxi/guias/papers_id');
    // Sealed: what the paper is does not stand in the table.
    const [row] = await db().select().from(roxiItems);
    expect(row).toMatchObject({ kind: 'paper', day: '2027-06-01' });
    expect(row!.bodySealed).not.toContain('dula');

    expect(await deliverDueReminders(db(), new Date('2027-04-02T14:59:00Z'))).toEqual({ sent: 0 });
    expect(await deliverDueReminders(db(), new Date('2027-04-02T15:00:00Z'))).toEqual({ sent: 1 });
    expect(await deliverDueReminders(db(), new Date('2027-04-02T15:01:00Z'))).toEqual({ sent: 0 });
    expect(await deliverDueReminders(db(), new Date('2027-05-25T15:00:00Z'))).toEqual({ sent: 1 });
    expect(await news(ana)).toEqual(['roxi.paper', 'roxi.paper']);
    const [notice] = await db().select().from(notifications).limit(1);
    expect(JSON.stringify([notice!.params, notice!.titleKey])).not.toContain('dula');
  });
  it('is still known after the last notice, and after its day', async () => {
    const ana = await member();
    await write(ana, ['mi cédula se vence el 5 de enero', 'sí']);
    expect((await write(ana, ['¿cuándo se me vence la cédula?'])).lines).toEqual(['Tu cédula se vence el 5 de enero de 2027.', 'Faltan 8 días.']);
    await deliverDueReminders(db(), new Date('2026-12-29T15:00:00Z'));
    await deliverDueReminders(db(), new Date('2027-01-04T15:00:00Z'));
    expect((await write(ana, ['¿cuándo se me vence la cédula?'], { now: new Date('2027-01-10T16:00:00Z') })).lines).toEqual(['Tu cédula se venció el 5 de enero de 2027.']);
    expect((await write(ana, ['¿qué papeles se me vencen?'])).lines).toHaveLength(2);
  });
  it('changes when it is renewed, and there is never two of the same', async () => {
    const ana = await member();
    await write(ana, ['mi cédula se vence el 5 de enero', 'sí']);
    await write(ana, ['la cédula se vence el 5 de enero de 2037', 'sí']);
    await write(ana, ['mi licencia se vence en marzo de 2028', 'sí']);
    expect((await listItems(db(), ana, 'paper')).map(({ title, day }) => [title, day]).sort()).toEqual([['la cédula', '2037-01-05'], ['tu licencia', '2028-03-01']]);
    expect((await write(ana, ['¿cuándo se vence mi licencia?'])).lines[0]).toBe('Tu licencia se vence en marzo de 2028.');
  });
  it('too close for a notice is kept all the same, and past is said to be', async () => {
    const ana = await member();
    const close = ['mi licencia se vence mañana', 'sí'];
    expect((await write(ana, close)).lines).toEqual(['Listo, lo guardé. Está muy cerca para avisarte antes.']);
    expect((await write(ana, ['mi pasaporte se vence el 3 de marzo de 2024'])).lines).toEqual(['Tu pasaporte se venció el 3 de marzo de 2024.']);
  });
  it('needs an account to be kept, and offers the calendar of their telephone', async () => {
    const said = await write(null, ['mi cédula se vence el 1 de junio de 2027', 'sí']);
    expect(said.lines.at(-1)).toContain('cuenta');
    expect(said.links[0]!.href).toContain('calendar');
    expect(await db().select().from(roxiItems)).toEqual([]);
  });
  it('never keeps the number of a document', async () => {
    const ana = await member();
    await expect(addItem(db(), ana, { kind: 'paper', body: { title: 'cédula 001-120385-0012K' }, day: '2027-06-01' }, NOW)).rejects.toThrow();
    await expect(addItem(db(), ana, { kind: 'paper', body: { title: 'tu cédula' }, day: 'junio' }, NOW)).rejects.toThrow();
  });
});

describe('how it went', () => {
  const remind = (userId: string, title: string, dueAt = NOW, more = {}) => addItem(db(), userId, { kind: 'reminder', body: { title }, dueAt, ...more }, NOW);
  it('is asked the morning after, once, and nothing of it stays', async () => {
    const ana = await member();
    await remind(ana, 'entrevista en el hotel');
    await deliverDueReminders(db(), NOW);
    // Hers and not theirs: no list shows it.
    expect((await listItems(db(), ana)).map(({ kind }) => kind)).toEqual(['reminder']);
    expect((await helloFor(db(), ana, 'Ana López', 'es', later(1))).at(-1)).not.toContain('¿Cómo te fue');
    expect(await deliverDueReminders(db(), later(23))).toEqual({ sent: 0 });
    expect(await deliverDueReminders(db(), later(24))).toEqual({ sent: 1 });
    expect(await news(ana)).toEqual(['roxi.reminder', 'roxi.after']);

    expect((await helloFor(db(), ana, 'Ana López', 'es', later(25))).at(-1)).toBe('¿Cómo te fue con «entrevista en el hotel»?');
    expect((await helloFor(db(), ana, 'Ana López', 'es', later(25))).at(-1)).not.toContain('¿Cómo te fue');
    expect(await askedAbout(db(), ana, later(25))).toEqual({ title: 'entrevista en el hotel' });
    expect((await write(ana, ['bien, me trataron muy bien'], { went: 'entrevista en el hotel' })).lines[0]).toBe('¡Qué buena noticia! Me alegro mucho por ti.');
    expect(await db().select().from(roxiItems).where(eq(roxiItems.kind, 'after'))).toEqual([]);
  });
  it('is not asked about what is nothing to tell, nor about what comes back every week', async () => {
    const ana = await member();
    await remind(ana, 'tomar agua');
    await db().insert(roxiItems).values({ userId: ana, kind: 'reminder', bodySealed: (await db().select().from(roxiItems))[0]!.bodySealed, dueAt: NOW, repeat: 'weekly' });
    await deliverDueReminders(db(), NOW);
    expect(await db().select().from(roxiItems).where(eq(roxiItems.kind, 'after'))).toEqual([]);
  });
  it('is asked after the day itself when they were reminded the evening before', async () => {
    const ana = await member();
    await remind(ana, 'mañana tengo el examen');
    await deliverDueReminders(db(), NOW);
    const [row] = await db().select().from(roxiItems).where(eq(roxiItems.kind, 'after'));
    expect(row!.dueAt!.toISOString()).toBe('2026-12-30T16:00:00.000Z');
  });
  it('is one question a day, says nothing of what is private, and goes away by itself', async () => {
    const ana = await member();
    await remind(ana, 'cita con el doctor', NOW, { private: true });
    await remind(ana, 'reunión de la escuela');
    await deliverDueReminders(db(), NOW);
    const rows = await db().select().from(roxiItems).where(eq(roxiItems.kind, 'after'));
    expect(rows).toHaveLength(1);
    await db().update(roxiItems).set({ private: true }).where(eq(roxiItems.kind, 'after'));
    expect(await privateCount(db(), ana)).toBe(1);
    await deliverDueReminders(db(), later(24));
    expect(await toAskAbout(db(), ana, later(25))).toEqual({ title: '' });
    await deliverDueReminders(db(), later(24 * (EXPIRY_RULES.askForDays + 1) + 1));
    expect(await db().select().from(roxiItems).where(eq(roxiItems.kind, 'after'))).toEqual([]);
  });
});
