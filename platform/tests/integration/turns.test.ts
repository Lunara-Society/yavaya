import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { and, eq, sql } from 'drizzle-orm';
import { TURN_RULES } from '@/config/business-rules';
import { resetServerEnvCache } from '@/config/env';
import { closeDb, db } from '@/server/db/client';
import { locations, notifications, tickets, turnAgendas, turnBookings, userProfiles, users } from '@/server/db/schema';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { register } from '@/server/domains/identity/service';
import { reply } from '@/server/domains/roxi/writing/reply';
import { talk } from '@/server/domains/roxi/writing/talk';
import { setBlocked } from '@/server/domains/safety/blocks';
import { report } from '@/server/domains/safety/reports';
import { turnsUpkeep } from '@/server/domains/turns/clock';
import { bookTurn, dropTurn, moveTurn, readShop, readSlip, shopsNear, turnsOf, type BookInput } from '@/server/domains/turns/customer';
import { acceptAll, agendaOf, askForAccount, cancelTurn, closeTime, countDays, dayOf, markTurn, pauseAgenda, refusePhone, runLate, saveAgenda, writeDown, type AgendaInput } from '@/server/domains/turns/shop';
import { startsIn } from '@/ui/turns/times';
import { resetTransactionalData } from '../helpers/database';

/** "Reserva tu turno" (docs/TURNS.md). */
const context = { networkHash: null, addressHash: 'turns-test', deviceFingerprint: null, userAgent: 'vitest' };
/** Saturday 26 December 2026, ten in the morning in Managua. */
const NOW = new Date('2026-12-26T16:00:00Z');
const [MINUTE, HOUR, DAY] = [60_000, 3_600_000, 86_400_000];
/** An hour of Managua. */
const at = (day: string, hour: string) => new Date(`2026-12-${day}T${hour}:00-06:00`);
const placeId = async (code: string) => (await db().select({ id: locations.id }).from(locations).where(eq(locations.code, code)))[0]!.id;
const MANAGUA = 'ca.ni.mn.managua';
const DAYS = [[], ...Array(5).fill([[480, 720], [780, 1020]]), [[480, 720]]] as const;

async function member(name: string, more: { phone?: string | null; status?: 'active' | 'pending_verification' } = {}): Promise<string> {
  const { userId } = await register(db(), { email: `turns-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true }, context);
  const profile = { locationId: await placeId(MANAGUA), whatsappE164: more.phone === undefined ? '+50588880000' : more.phone };
  await db().insert(userProfiles).values({ userId, ...profile }).onConflictDoUpdate({ target: userProfiles.userId, set: profile });
  await db().update(users).set({ status: more.status ?? 'active' }).where(eq(users.id, userId));
  await db().delete(notifications);
  return userId;
}
const save = async (userId: string, more: Partial<AgendaInput> = {}) => {
  const locationId = more.locationId ?? (await placeId(MANAGUA));
  return db().transaction((tx) => saveAgenda(tx, userId, { name: 'Barbería Don Chepe', trade: 'barber', corner: 'De la gasolinera, media cuadra al sur', week: DAYS, services: [{ name: 'Corte', minutes: 40, priceMinor: 15_000 }, { name: 'Barba', minutes: 20, priceMinor: 8_000 }], ...more, locationId }, NOW));
};
const shopOf = async (slug: string, now = NOW) => (await readShop(db(), slug, { viewerId: null, now }))!;
type Try = Partial<Omit<BookInput, 'slug'>> & { userId?: string; now?: Date; service?: string };
const book = async (slug: string, startsAt: Date | null, { userId, now = NOW, service = 'Corte', ...more }: Try = {}) => {
  const serviceId = more.serviceId ?? (await shopOf(slug, now)).services.find(({ name }) => name === service)!.id;
  return db().transaction((tx) => bookTurn(tx, { slug, serviceId, startsAt, who: 'Luis Ñurinda', phone: '8765 4321', ...more }, { userId: userId ?? null, now }));
};
const news = async (userId: string) => (await db().select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.category, 'turns'))).orderBy(notifications.createdAt)).map(({ type, params }) => ({ type, params }));
const kinds = async (userId: string) => (await news(userId)).map(({ type }) => type);
const mineOf = async (userId: string) => (await agendaOf(db(), userId, NOW))!;
const slip = (code: string, now = NOW) => readSlip(db(), code, now);

beforeEach(async () => { process.env.ROXI_KEY = 'turns-test-key-with-more-than-32-letters-01'; resetServerEnvCache(); await db().delete(turnAgendas); await resetTransactionalData(); });
afterAll(async () => { delete process.env.ROXI_KEY; resetServerEnvCache(); await closeDb(); });

describe('the agenda of a shop', () => {
  it('is opened with a link that can be read, and keeps it for ever', async () => {
    const [ana, eva] = [await member('Ana'), await member('Eva')];
    expect(await save(ana)).toEqual({ slug: 'barberia-don-chepe', created: true });
    expect(await save(ana, { name: 'Otra cosa' })).toEqual({ slug: 'barberia-don-chepe', created: false });
    expect(await save(eva)).toEqual({ slug: 'barberia-don-chepe-2', created: true });
    // A page of ours has that name already.
    expect(await save(await member('Mia'), { name: 'Agenda' })).toMatchObject({ slug: 'turno-agenda' });
    expect(await save(await member('Leo'), { name: '¡¡¡ ###' })).toMatchObject({ slug: 'turno' });
  });
  it.each<[string, Partial<AgendaInput>]>([
    ['turns.error.name', { name: 'A' }], ['turns.error.trade', { trade: 'doctor' }], ['turns.error.week', { week: Array(7).fill([]) }], ['turns.error.week', { week: [[[900, 480]], [], [], [], [], [], []] }], ['turns.error.week', { week: 'siempre' }],
    ['turns.error.services', { services: [{ name: ' ', minutes: 30, priceMinor: null }] }], ['turns.error.minutes', { services: [{ name: 'Corte', minutes: 0, priceMinor: null }] }], ['turns.error.minutes', { services: [{ name: 'Corte', minutes: 'x', priceMinor: null }] }],
    ['turns.error.scam', { note: 'Deposita antes en www.pago-seguro.com' }], ['turns.error.scam', { note: 'Mándame el código que te llegó por SMS' }],
  ])('is not opened with something wrong: %s', async (key, more) => { await expect(save(await member('Ana'), more)).rejects.toMatchObject({ messageKey: key }); });
  it('needs a confirmed account and a WhatsApp', async () => {
    await expect(save(await member('Ana', { status: 'pending_verification' }))).rejects.toMatchObject({ messageKey: 'turns.error.verify_email' });
    await expect(save(await member('Ana', { phone: null }))).rejects.toMatchObject({ messageKey: 'turns.error.phone' });
  });
  it('shows its free hours, on its own clock, and never who has the others', async () => {
    const { slug } = await save(await member('Ana'));
    await book(slug, at('28', '10:00'), { ask: 'con navaja' });
    const shop = await shopOf(slug);
    // It is Saturday at ten: what is left of today begins at half past, and tomorrow is shut.
    expect(shop.days[0]).toMatchObject({ day: '2026-12-26', free: [[at('26', '10:30').getTime(), at('26', '12:00').getTime()]] });
    expect(shop.days[1]).toMatchObject({ day: '2026-12-27', free: [], open: [] });
    expect(shop.days[2]!.free).toEqual([[at('28', '08:00').getTime(), at('28', '10:00').getTime()], [at('28', '10:40').getTime(), at('28', '12:00').getTime()], [at('28', '13:00').getTime(), at('28', '17:00').getTime()]]);
    expect(shop.days).toHaveLength(TURN_RULES.daysAhead);
    expect(JSON.stringify(shop)).not.toMatch(/urinda|4321|navaja/);
    expect(await readShop(db(), 'no-existe', { viewerId: null, now: NOW })).toBeNull();
  });
});

describe('taking a turn', () => {
  it('needs no account: who has the slip has the turn', async () => {
    const ana = await member('Ana');
    const { slug } = await save(ana);
    const { code } = await book(slug, at('28', '09:20'), { ask: 'con navaja' });
    expect(await slip(code)).toMatchObject({ state: 'booked', who: 'Luis Ñurinda', service: 'Corte', priceMinor: 15_000, startsAt: at('28', '09:20'), endsAt: at('28', '10:00'), before: 0, late: 0, canChange: true, told: false, shop: { name: 'Barbería Don Chepe', place: 'Managua', phone: '+50588880000' } });
    // Read out loud, with a dash and small letters.
    expect(await slip(`${code.slice(0, 5)}-${code.slice(5)}`.toLowerCase())).not.toBeNull();
    expect(await slip('AAAA2222BB')).toBeNull();
    // The shop is told, without the name; and it reads it in its agenda, with the country that nobody wrote.
    expect(await news(ana)).toEqual([{ type: 'turns.new', params: { service: 'Corte', day: 'lunes 28', hour: '9:20 am' } }]);
    expect(await dayOf(db(), await mineOf(ana), '2026-12-28')).toMatchObject([{ who: 'Luis Ñurinda', phone: '50587654321', ask: 'con navaja', by: 'customer', member: false, state: 'booked' }]);
    expect((await countDays(db(), await mineOf(ana), NOW))[2]).toEqual({ day: '2026-12-28', turns: 1 });
  });
  it('keeps nothing of theirs that can be read in the database', async () => {
    const { slug } = await save(await member('Ana'));
    const { code } = await book(slug, at('28', '09:20'), { ask: 'con navaja' });
    const [row] = await db().select().from(turnBookings);
    expect(JSON.stringify(row)).not.toMatch(new RegExp(`urinda|8765|navaja|${code}`));
  });
  it('gives one chair to one person, although forty press at once', async () => {
    const { slug } = await save(await member('Ana'));
    const tries = await Promise.allSettled(Array.from({ length: 40 }, (_, i) => book(slug, at('28', i % 2 ? '09:00' : '09:20'), { who: 'Persona', phone: `8765 ${String(4000 + i)}` })));
    expect(tries.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    for (const one of tries) if (one.status === 'rejected') expect(one.reason).toMatchObject({ messageKey: 'turns.error.taken' });
    expect(await db().select().from(turnBookings)).toHaveLength(1);
  });
  it.each<[string, Date | null, Try]>([
    ['turns.error.taken', at('27', '09:00'), {}], ['turns.error.taken', at('28', '11:30'), {}], ['turns.error.taken', at('28', '07:00'), {}], ['turns.error.taken', at('26', '09:00'), {}], ['turns.error.taken', new Date('2027-02-01T15:00:00Z'), {}],
    ['turns.error.hour', null, {}], ['turns.error.hour', new Date(NaN), {}], ['turns.error.hour', new Date(at('28', '09:00').getTime() + 1), {}],
    ['turns.error.who', at('28', '09:00'), { who: '123' }], ['turns.error.who', at('28', '09:00'), { who: 'gana.dinero.com' }], ['turns.error.your_phone', at('28', '09:00'), { phone: '' }], ['turns.error.your_phone', at('28', '09:00'), { phone: '12' }], ['turns.error.link', at('28', '09:00'), { ask: 'mira www.premio.com' }],
    ['turns.error.service', at('28', '09:00'), { serviceId: 'otra-cosa' }],
  ])('is refused: %s', async (key, startsAt, more) => { const { slug } = await save(await member('Ana')); await expect(book(slug, startsAt, more)).rejects.toMatchObject({ messageKey: key }); });
  it('from a page that was open for a while, still works until its very hour', async () => {
    const { slug } = await save(await member('Ana'));
    await expect(book(slug, at('26', '10:30'), { now: at('26', '10:25') })).resolves.toMatchObject({ code: expect.any(String) });
    await expect(book(slug, at('26', '11:10'), { now: at('26', '11:11'), phone: '8000 1111' })).rejects.toMatchObject({ messageKey: 'turns.error.taken' });
  });
  it('every time that is offered can be taken', async () => {
    const { slug } = await save(await member('Ana'));
    const shop = await shopOf(slug);
    const starts = shop.days.slice(0, 4).flatMap(({ free }) => startsIn(free, 40 * MINUTE, { from: TURN_RULES.step.from * MINUTE, to: TURN_RULES.step.to * MINUTE }));
    expect(starts.length).toBeGreaterThan(20);
    for (const [i, start] of starts.entries()) await book(slug, new Date(start), { phone: `8765 ${1000 + i}` });
    expect((await shopOf(slug)).days.slice(0, 4).flatMap(({ free }) => startsIn(free, 40 * MINUTE, { from: 15 * MINUTE, to: HOUR }))).toEqual([]);
  });
  it('one telephone cannot fill the day of a shop', async () => {
    const { slug } = await save(await member('Ana'));
    for (const hour of ['08:00', '08:40', '09:20']) await book(slug, at('28', hour));
    await expect(book(slug, at('28', '10:00'))).rejects.toMatchObject({ messageKey: 'turns.error.enough' });
    // Written in another way, it is the same one.
    await expect(book(slug, at('28', '10:00'), { phone: '+505 8765-4321' })).rejects.toMatchObject({ messageKey: 'turns.error.enough' });
    await expect(book(slug, at('28', '10:00'), { phone: '8111 2222' })).resolves.toBeTruthy();
  });
  it('can be only for whoever has an account, when somebody plays jokes', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const { slug } = await save(ana);
    await db().transaction((tx) => askForAccount(tx, ana, true));
    await expect(book(slug, at('28', '09:00'))).rejects.toMatchObject({ messageKey: 'turns.error.members' });
    await expect(book(slug, at('28', '09:00'), { userId: luis })).resolves.toBeTruthy();
    expect(await shopOf(slug)).toMatchObject({ membersOnly: true });
  });
  it('a shop does not get more in a day than anybody could attend', async () => {
    const ana = await member('Ana');
    const { slug } = await save(ana);
    const { agenda } = await mineOf(ana);
    await db().insert(turnBookings).values(Array.from({ length: TURN_RULES.perAgendaDay }, (_, i) => ({ agendaId: agenda.id, startsAt: new Date(NOW.getTime() - DAY), endsAt: new Date(NOW.getTime() - DAY + i), state: 'dropped', createdAt: NOW })));
    await expect(book(slug, at('28', '09:00'))).rejects.toMatchObject({ messageKey: 'turns.error.write_them' });
  });
  it('is not for the owner, nor for whoever was blocked, nor for a number that they refused', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const { slug } = await save(ana);
    await expect(book(slug, at('28', '09:00'), { userId: ana })).rejects.toMatchObject({ messageKey: 'turns.error.own' });
    const { id } = await book(slug, at('28', '09:00'));
    await db().transaction((tx) => refusePhone(tx, ana, id));
    await expect(book(slug, at('28', '10:00'))).rejects.toMatchObject({ messageKey: 'turns.error.write_them' });
    // By mistake, too: the shop sees how many there are, and takes them back.
    expect((await agendaOf(db(), ana, NOW))?.refused).toBe(1);
    await db().transaction((tx) => acceptAll(tx, ana));
    await expect(book(slug, at('28', '10:00'))).resolves.toBeTruthy();
    await db().transaction((tx) => setBlocked(tx, { userId: ana, otherUserId: luis, on: true }));
    await expect(book(slug, at('28', '11:00'), { userId: luis, phone: '8111 3333' })).rejects.toMatchObject({ messageKey: 'turns.error.write_them' });
  });
});

describe('when things change', () => {
  it('the hour is changed with the same slip, and the old one is free', async () => {
    const ana = await member('Ana');
    const { slug } = await save(ana);
    const { code } = await book(slug, at('28', '09:20'));
    await book(slug, at('28', '10:00'), { phone: '8111 2222' });
    const move = (to: Date) => db().transaction((tx) => moveTurn(tx, code, to, NOW));
    await expect(move(at('28', '10:20'))).rejects.toMatchObject({ messageKey: 'turns.error.taken' });
    expect((await slip(code))!.startsAt).toEqual(at('28', '09:20'));
    // On top of its own time: only theirs is there.
    await move(at('28', '09:00'));
    await move(at('29', '14:00'));
    expect((await slip(code))!).toMatchObject({ startsAt: at('29', '14:00'), endsAt: at('29', '14:40'), state: 'booked' });
    await expect(book(slug, at('28', '09:20'), { phone: '8111 4444' })).resolves.toBeTruthy();
    expect(await kinds(ana)).toEqual(expect.arrayContaining(['turns.moved']));
  });
  it('given back, somebody else can have it; and it is given back once', async () => {
    const ana = await member('Ana');
    const { slug } = await save(ana);
    const { code } = await book(slug, at('28', '09:20'));
    await db().transaction((tx) => dropTurn(tx, code, NOW));
    expect(await slip(code)).toMatchObject({ state: 'dropped', canChange: false });
    await expect(db().transaction((tx) => dropTurn(tx, code, NOW))).rejects.toMatchObject({ messageKey: 'turns.error.changed' });
    await expect(book(slug, at('28', '09:20'), { phone: '8111 2222' })).resolves.toBeTruthy();
    expect(await kinds(ana)).toEqual(['turns.new', 'turns.dropped', 'turns.new']);
    expect(await dayOf(db(), await mineOf(ana), '2026-12-28')).toHaveLength(1);
  });
  it('the shop cancels: whoever has an account is told, and of the others it says so', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const { slug } = await save(ana);
    const [known, stranger] = [await book(slug, at('28', '09:20'), { userId: luis }), await book(slug, at('28', '10:00'), { phone: '8111 2222' })];
    expect(await db().transaction((tx) => cancelTurn(tx, ana, known.id))).toMatchObject({ told: true, day: '2026-12-28' });
    expect(await db().transaction((tx) => cancelTurn(tx, ana, stranger.id))).toMatchObject({ told: false });
    expect(await news(luis)).toEqual([{ type: 'turns.cancelled', params: { shop: 'Barbería Don Chepe', service: 'Corte', day: 'lunes 28', hour: '9:20 am' } }]);
    expect(await slip(stranger.code)).toMatchObject({ state: 'cancelled' });
  });
  it('running late shows on the slips of today and rings for whoever has an account', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const { slug } = await save(ana);
    const [first, second, monday] = [await book(slug, at('26', '10:30'), { phone: '8111 2222' }), await book(slug, at('26', '11:10'), { userId: luis }), await book(slug, at('28', '09:00'))];
    expect(await db().transaction((tx) => runLate(tx, ana, 20, NOW))).toEqual({ waiting: 2 });
    expect(await slip(first.code)).toMatchObject({ late: 20, before: 0 });
    expect(await slip(second.code)).toMatchObject({ late: 20, before: 1 });
    expect(await slip(monday.code)).toMatchObject({ late: 0 });
    expect((await shopOf(slug)).late).toBe(20);
    expect(await news(luis)).toMatchObject([{ type: 'turns.late', params: { minutes: 20, hour: '11:10 am' } }]);
    // Said twice, it is told once. And tomorrow it is forgotten.
    await db().transaction((tx) => runLate(tx, ana, 20, NOW));
    expect(await kinds(luis)).toEqual(['turns.late']);
    expect((await shopOf(slug, new Date(NOW.getTime() + 2 * DAY))).late).toBe(0);
  });
  it('the shop writes somebody down, closes for a while, and stops', async () => {
    const ana = await member('Ana');
    const { slug } = await save(ana);
    const corte = (await shopOf(slug)).services[0]!.id;
    const write = (startsAt: Date, more = {}) => db().transaction((tx) => writeDown(tx, ana, { serviceId: corte, startsAt, who: 'Doña Mirna', phone: '', ...more }, NOW));
    // Also outside its hours: it is its own shop.
    await write(at('27', '18:00'));
    await write(at('28', '09:00'), { phone: '8765 4321' });
    await expect(write(at('28', '09:20'))).rejects.toMatchObject({ messageKey: 'turns.error.busy' });
    await expect(book(slug, at('28', '09:20'))).rejects.toMatchObject({ messageKey: 'turns.error.taken' });
    expect(await db().transaction((tx) => closeTime(tx, ana, { day: '2026-12-28', from: 480, to: 720 }))).toEqual({ inside: 1 });
    await expect(book(slug, at('28', '10:00'))).rejects.toMatchObject({ messageKey: 'turns.error.taken' });
    const [, block] = (await dayOf(db(), await mineOf(ana), '2026-12-28')).sort((a, b) => a.kind.localeCompare(b.kind) * -1);
    await db().transaction((tx) => cancelTurn(tx, ana, block!.id));
    await expect(book(slug, at('28', '10:00'))).resolves.toBeTruthy();
    await db().transaction((tx) => pauseAgenda(tx, ana, false));
    expect(await shopOf(slug)).toMatchObject({ open: false });
    await expect(book(slug, at('28', '11:00'), { phone: '8111 2222' })).rejects.toMatchObject({ messageKey: 'turns.error.write_them' });
    expect(await shopsNear(db(), { viewerId: null, now: NOW })).toEqual([]);
  });
  it('whoever did not come leaves the time free, and it can be corrected', async () => {
    const ana = await member('Ana');
    const { slug } = await save(ana);
    const { id } = await book(slug, at('26', '10:30'));
    const mark = (state: 'came' | 'missed' | 'booked') => db().transaction((tx) => markTurn(tx, ana, id, state));
    await mark('missed');
    await book(slug, at('26', '10:30'), { phone: '8111 2222' });
    await expect(mark('came')).rejects.toMatchObject({ messageKey: 'turns.error.busy' });
  });
  it('nobody else touches the agenda of a shop', async () => {
    const [ana, eva] = [await member('Ana'), await member('Eva')];
    const { slug } = await save(ana); await save(eva);
    const { id } = await book(slug, at('28', '09:20'));
    for (const run of [cancelTurn, refusePhone] as const) await expect(db().transaction((tx): Promise<unknown> => run(tx, eva, id))).rejects.toMatchObject({ code: 'not_found' });
    await expect(db().transaction((tx) => markTurn(tx, eva, id, 'came'))).rejects.toMatchObject({ code: 'not_found' });
    await expect(db().transaction((tx) => pauseAgenda(tx, id, false))).rejects.toThrow();
  });
});

describe('by the clock', () => {
  it('tells the day before, an hour before, and the shop before its first', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const { slug } = await save(ana);
    await book(slug, at('28', '09:20'), { userId: luis }); await book(slug, at('28', '10:00'), { phone: '8111 2222' });
    await db().delete(notifications);
    await turnsUpkeep(db(), new Date(NOW.getTime() + HOUR));
    expect([await kinds(ana), await kinds(luis)]).toEqual([[], []]);
    await turnsUpkeep(db(), at('27', '09:30')); await turnsUpkeep(db(), at('27', '09:45'));
    expect(await news(luis)).toEqual([{ type: 'turns.tomorrow', params: { shop: 'Barbería Don Chepe', service: 'Corte', day: 'lunes 28', hour: '9:20 am' } }]);
    await turnsUpkeep(db(), at('28', '08:30')); await turnsUpkeep(db(), at('28', '08:45'));
    expect(await kinds(luis)).toEqual(['turns.tomorrow', 'turns.soon']);
    expect(await news(ana)).toEqual([{ type: 'turns.morning', params: { n: 2, hour: '9:20 am' } }]);
    // Before the second one, silence.
    await turnsUpkeep(db(), at('28', '09:30'));
    expect(await kinds(ana)).toEqual(['turns.morning']);
  });
  it('erases it all a week after its day', async () => {
    const { slug } = await save(await member('Ana'));
    const { code } = await book(slug, at('28', '09:20'));
    expect(await turnsUpkeep(db(), new Date('2027-01-04T15:00:00Z'))).toMatchObject({ erased: 0 });
    expect(await turnsUpkeep(db(), new Date('2027-01-04T17:00:00Z'))).toMatchObject({ erased: 1 });
    expect(await slip(code)).toBeNull();
  });
});

describe('leaving, and being reported', () => {
  it('a shop that leaves tells whoever had a turn, and nothing is left of anybody', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const { slug } = await save(ana);
    // The account is closed at the real hour of today, so the turn has to be to come.
    const soon = new Date(Math.ceil(Date.now() / MINUTE) * MINUTE + DAY);
    const { id } = await book(slug, at('28', '09:20'), { userId: luis });
    await db().update(turnBookings).set({ startsAt: soon, endsAt: new Date(soon.getTime() + HOUR) }).where(eq(turnBookings.id, id));
    await deleteOwnAccount(db(), { userId: ana });
    expect(await kinds(luis)).toEqual(['turns.cancelled']);
    expect([await db().select().from(turnAgendas), await db().select().from(turnBookings)]).toEqual([[], []]);
  });
  it('whoever leaves gives their turns back', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const { slug } = await save(ana);
    await book(slug, at('28', '09:20'), { userId: luis });
    await deleteOwnAccount(db(), { userId: luis });
    expect(await db().select().from(turnBookings)).toEqual([]);
    expect(await db().select().from(turnAgendas)).toHaveLength(1);
  });
  it('is reported, and once taken down it does not come back by saving it again', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const { slug } = await save(ana);
    const { id } = await shopOf(slug);
    await db().transaction((tx) => report(tx, luis, { kind: 'turns', id, reason: 'scam', note: '' }));
    expect(await db().select().from(tickets).where(eq(tickets.subjectType, 'turn_agenda'))).toHaveLength(1);
    await db().update(turnAgendas).set({ state: 'removed' }).where(eq(turnAgendas.id, id));
    expect(await readShop(db(), slug, { viewerId: null, now: NOW })).toBeNull();
    await expect(save(ana)).rejects.toMatchObject({ messageKey: 'turns.error.removed' });
    // And leaving does not wipe the proof.
    await deleteOwnAccount(db(), { userId: ana });
    expect(await db().select({ n: sql<number>`count(*)::int` }).from(turnAgendas)).toEqual([{ n: 1 }]);
  });
});

describe('Roxi', () => {
  const ask = async (text: string, userId?: string) => reply(db(), talk([text], { locale: 'es', today: new Date('2026-12-26T00:00:00Z'), place: 'web' }), { locale: 'es', place: 'web', now: NOW, timeZone: 'America/Managua', ...(userId ? { member: { userId, sessionId: 'x' } } : {}) });
  it('finds who takes turns, where they say', async () => {
    await save(await member('Ana'));
    expect((await ask('quiero apartar un turno en la barbería')).found).toMatchObject([{ title: 'Barbería Don Chepe', detail: 'Barbería · Managua · Lo más pronto: hoy, 10:30 am', url: '/turno/barberia-don-chepe' }]);
    expect((await ask('necesito cita para uñas')).found).toBeUndefined();
    expect((await ask('quiero un turno en la barbería en León')).lines[0]).toContain('en León');
  });
  it('writes the sheet with what they said, which goes after the "#"', async () => {
    const said = 'atiendo de lunes a sábado de 8 a 6, corte 150';
    const link = (await ask(said, await member('Ana'))).links[0]!.href;
    expect(link.startsWith('/turno/agenda#')).toBe(true);
    expect(new URLSearchParams(link.split('#')[1]).get('dice')).toBe(said);
    expect((await ask(said)).links[0]!.href).toBe('/register?next=/turno/agenda');
  });
  it('says what they have, on both sides, without names', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const { slug } = await save(ana);
    await book(slug, at('26', '10:30'), { userId: luis });
    const shop = await ask('qué turnos tengo hoy', ana);
    expect(shop).toMatchObject({ lines: ['Hoy te falta 1 turno:'], rows: [{ label: 'Corte', amount: '10:30 am' }] });
    expect(JSON.stringify(shop)).not.toContain('urinda');
    expect(await ask('a qué hora es mi turno', luis)).toMatchObject({ rows: [{ label: 'Corte · Barbería Don Chepe' }] });
    expect(await ask('qué tengo hoy', luis)).toMatchObject({ rows: [{ label: 'Corte · Barbería Don Chepe' }] });
    expect(await turnsOf(db(), luis, NOW)).toHaveLength(1);
  });
});
