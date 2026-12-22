import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_BOOK, dosesFor, hourWords, markDose, timeOf, visitsAhead, type CareBook } from './careFacts.ts';

const book: CareBook = { ...EMPTY_BOOK, medicines: [{ id: 'a', name: 'Losartán', dose: '1', times: ['20:00', '08:00'] }, { id: 'b', name: 'Metformina', dose: '1', times: ['13:30'] }] };
const at = (hour: number, minute = 0) => new Date(2026, 11, 21, hour, minute);

test('the day in order: a dose nobody marked is late only after an hour', () => {
  assert.deepEqual(dosesFor(book, at(8, 40)).map((dose) => [dose.key, dose.state]), [['a@08:00', 'coming'], ['b@13:30', 'coming'], ['a@20:00', 'coming']]);
  assert.equal(dosesFor(book, at(9, 1))[0]?.state, 'late');
});

test('marking a dose says when, and marking it again takes it back', () => {
  const marked = markDose(book, 'a@08:00', at(8, 12));
  assert.deepEqual([dosesFor(marked, at(15))[0]?.state, dosesFor(marked, at(15))[0]?.takenAt], ['taken', '08:12']);
  assert.equal(dosesFor(markDose(marked, 'a@08:00', at(8, 13)), at(8, 14))[0]?.takenAt, null);
  assert.equal(dosesFor(marked, new Date(2026, 11, 22, 7))[0]?.state, 'coming', 'tomorrow starts clean');
});

test('old days are let go', () => {
  const old = { ...book, taken: { '2026-01-02': { 'a@08:00': '08:00' }, '2026-12-20': { 'a@08:00': '08:05' } } };
  assert.deepEqual(Object.keys(markDose(old, 'a@08:00', at(8)).taken), ['2026-12-20', '2026-12-21']);
});

test('hours as they are said', () => {
  assert.deepEqual(['00:00', '08:05', '12:30', '20:00'].map(hourWords), ['12:00 a. m.', '8:05 a. m.', '12:30 p. m.', '8:00 p. m.'].map((hour) => hour.replaceAll(' ', '\u00a0')));
  assert.equal(timeOf(1230), '20:30');
});

test('an appointment stays in sight until two hours after it began', () => {
  const visit = { id: 'v', what: 'Control', place: '', at: at(10).toISOString() };
  assert.equal(visitsAhead({ ...book, visits: [visit] }, at(11, 59)).length, 1);
  assert.equal(visitsAhead({ ...book, visits: [visit] }, at(12, 1)).length, 0);
});
