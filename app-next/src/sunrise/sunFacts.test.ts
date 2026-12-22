import assert from 'node:assert/strict';
import test from 'node:test';
import { EMPTY_BOOK, type CareBook } from '../salud/careFacts.ts';
import { byHere, codeIn, hourAloud, inOrder, later, minuteIn, needsYou, remindersFor, risen, spaced, sunDay, theirMinute, todayOf, together, type TheirSun } from './sunFacts.ts';

/** "Buenos días" on the phone. The dates are local ones: a morning is the phone's own. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

test('a morning begins at three: before that it is still last night, as on the server', () => {
  assert.equal(sunDay(at(23, 2, 59)), '2026-12-22');
  assert.equal(sunDay(at(23, 3)), '2026-12-23');
  assert.equal(risen(at(22, 6, 52).toISOString(), at(23, 1)), true);
  assert.equal(risen(at(22, 6, 52).toISOString(), at(23, 6)), false);
  assert.equal(risen(null, at(23, 6)), false);
});

test('the later of what this phone and the server know', () => {
  assert.equal(later('2026-12-22T12:00:00Z', '2026-12-22T13:00:00.000Z'), '2026-12-22T13:00:00.000Z');
  assert.equal(later(null, '2026-12-22T13:00:00Z'), '2026-12-22T13:00:00Z');
  assert.equal(later(null, null), null);
});

const sun = (name: string, over: Partial<TheirSun> = {}): TheirSun => ({ id: name, name, state: 'up', byMinute: 540, timeZone: 'America/Managua', lastAt: '2026-12-22T12:52:00Z', callAt: null, restUntil: null, spoke: null, byEmail: false, hugAt: null, ...over });

test('whoever needs somebody comes first', () => {
  const order = inOrder([sun('Rosa'), sun('Elena', { state: 'resting' }), sun('Beto', { callAt: '2026-12-22T13:00:00Z' }), sun('Chepe', { state: 'waiting' }), sun('Marta', { state: 'late' })]);
  assert.deepEqual(order.map((one) => one.name), ['Marta', 'Beto', 'Chepe', 'Rosa', 'Elena']);
  assert.deepEqual(order.filter(needsYou).map((one) => one.name), ['Marta', 'Beto']);
});

test('names are said together as people do', () => {
  assert.equal(together(['Ana']), 'Ana');
  assert.equal(together(['Ana', 'Luis']), 'Ana y Luis');
  assert.equal(together(['Ana', 'Luis', 'Inés']), 'Ana, Luis e Inés');
  assert.equal(together(['Ana', 'Hierro']), 'Ana y Hierro');
  assert.equal(together([]), '');
});

test('hours are said, not read out in figures', () => {
  assert.equal(hourAloud(8 * 60), 'las ocho de la mañana');
  assert.equal(hourAloud(8 * 60 + 30), 'las ocho y media de la mañana');
  assert.equal(hourAloud(13 * 60 + 15), 'la una y cuarto de la tarde');
  assert.equal(hourAloud(12 * 60), 'las doce del mediodía');
  assert.equal(hourAloud(20 * 60 + 50), 'las ocho y 50 de la noche');
  assert.equal(hourAloud(20), 'las doce y 20 de la madrugada');
});

test('today brings what is still to be taken, by hour, and only the appointments of today', () => {
  const book: CareBook = {
    ...EMPTY_BOOK,
    medicines: [{ id: 'a', name: 'Losartán', dose: '50 mg', times: ['08:00', '20:00'] }, { id: 'b', name: 'Metformina', dose: '', times: ['08:00'] }],
    visits: [{ id: '1', what: 'Cardiología', place: 'Hospital', at: at(22, 14).toISOString() }, { id: '2', what: 'Ojos', place: '', at: at(23, 9).toISOString() }],
    taken: { '2026-12-22': { 'b@08:00': '07:58' } },
  };
  assert.deepEqual(todayOf(book, at(22, 7)), { doses: [{ minute: 480, names: ['Losartán'] }, { minute: 1200, names: ['Losartán'] }], visits: [{ minute: 840, what: 'Cardiología', place: 'Hospital' }] });
  assert.deepEqual(todayOf(EMPTY_BOOK, at(22, 7)), { doses: [], visits: [] });
});

test('the phone reminds on the mornings to come, and never about a sun that is already up', () => {
  const plan = { now: at(22, 6), wakeMinute: 420, byMinute: 540, up: false, watched: true };
  const before = remindersFor(plan);
  assert.deepEqual(before.slice(0, 3).map((one) => one.id), ['sol:2026-12-22:wake', 'sol:2026-12-22:last', 'sol:2026-12-23:wake']);
  assert.equal(before[1]!.at.getTime(), at(22, 8, 30).getTime());
  assert.equal(remindersFor({ ...plan, up: true })[0]!.id, 'sol:2026-12-23:wake');
  // Awake at one in the night, with yesterday's sun: the next one is in a few hours, not tomorrow.
  assert.equal(remindersFor({ ...plan, now: at(23, 1), up: true })[0]!.id, 'sol:2026-12-23:wake');
  // An hour that has gone by today is not rung.
  assert.equal(remindersFor({ ...plan, now: at(22, 8) })[0]!.id, 'sol:2026-12-22:last');
  // Nobody would be told: there is no last call to give.
  assert.deepEqual([...new Set(remindersFor({ ...plan, watched: false }).map((one) => one.kind))], ['wake']);
  assert.deepEqual(remindersFor({ ...plan, wakeMinute: null, watched: false }), []);
  assert.equal(new Set(before.map((one) => one.id)).size, before.length);
});

test('hours in two places', () => {
  const now = new Date('2026-12-22T15:00:00Z');
  assert.equal(minuteIn('America/Managua', now), 9 * 60);
  assert.equal(minuteIn('Europe/Madrid', now), 16 * 60);
  assert.equal(minuteIn('Yavaya/Sol', now), null);
  const here = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  assert.equal(theirMinute(here, now), null);
  assert.equal(byHere({ byMinute: 540, timeZone: here }, now), 540);
  // Whatever zone this runs in, nine over there is a fixed distance from now.
  const local = now.getHours() * 60 + now.getMinutes();
  assert.equal(byHere({ byMinute: 540, timeZone: 'America/Managua' }, now), local);
});

test('a code is read however it is typed, and a word is not a code', () => {
  assert.equal(codeIn('k7mt 4qxb'), 'K7MT4QXB');
  assert.equal(codeIn('K7MT-4QXB'), 'K7MT4QXB');
  assert.equal(codeIn('gente'), null);
  assert.equal(codeIn(undefined), null);
  assert.equal(spaced('K7MT4QXB'), 'K7MT 4QXB');
});
