import assert from 'node:assert/strict';
import { test } from 'node:test';
import { messageOf, sheetHtml, sheetOf } from './paperFacts.ts';
import type { Book, Person, Reading } from './vitalsFacts.ts';

const NOW = new Date(2027, 0, 20, 21, 0).getTime();
const rosa: Person = { id: 'yo', name: 'Rosa <b>', who: 'adult', has: ['diabetes'], known: true };
const at = (day: number, hour: number) => new Date(2027, 0, day, hour, 5).getTime();
const readings: Reading[] = [
  { id: '1', person: 'yo', kind: 'pressure', at: at(20, 7), upper: 134, lower: 85, pulse: 72, of: 2 },
  { id: '2', person: 'yo', kind: 'pressure', at: at(19, 20), upper: 128, lower: 81 },
  { id: '3', person: 'yo', kind: 'sugar', at: at(19, 6), upper: 118, when: 'before' },
  { id: '4', person: 'otro', kind: 'pressure', at: at(19, 6), upper: 200, lower: 120 },
  { id: '5', person: 'yo', kind: 'heat', at: at(1, 6), upper: 38, place: 'armpit' },
];
const book: Book = { people: [rosa], readings };
const medicines = [{ id: 'm', name: 'Losartán', dose: '50 mg', times: ['08:00', '20:00'] }];

test('the sheet has what was measured in those days, of that person, and their medicines', () => {
  const sheet = sheetOf(book, rosa, medicines, 'week', NOW);
  assert.equal(sheet.who, 'Rosa <b>, de 13 años o más, diabetes');
  assert.deepEqual(sheet.sections.map(({ kind, count }) => [kind, count]), [['pressure', 3], ['sugar', 1]]);
  assert.deepEqual(sheet.sections[0]!.rows.map(({ value }) => value), ['134/85', '128/81']);
  assert.equal(sheet.sections[0]!.rows[0]!.note, 'pulso 72, promedio de 2');
  assert.equal(sheet.sections[1]!.rows[0]!.note, 'antes de comer');
  assert.match(sheet.takes[0]!, /^Losartán 50 mg: 8:00/);
  assert.equal(sheetOf(book, rosa, [], 'month', NOW).sections.length, 3);
});

test('what they wrote is printed as they wrote it', () => {
  const html = sheetHtml(sheetOf(book, rosa, medicines, 'week', NOW), 'Hecha hoy');
  assert.ok(html.includes('Rosa &lt;b&gt;') && !html.includes('Rosa <b>'));
  assert.ok(html.includes('134/85') && html.includes('Hecha hoy') && !html.includes('200/120'));
  assert.ok(!html.includes('undefined') && !html.includes('NaN'));
  // The first date starts at the edge of the paper and the last ends there: neither is cut.
  const dates = [...html.matchAll(/<text x="([\d.]+)" y="165"[^>]*text-anchor="(\w+)"/g)].map(([, x, anchor]) => ({ x: Number(x), anchor }));
  assert.ok(dates.length > 1 && dates.every(({ x, anchor }) => (x > 30 || anchor === 'start') && (x < 576 || anchor === 'end')));
});

test('the message says the same, short enough to be read', () => {
  const text = messageOf(sheetOf(book, rosa, medicines, 'week', NOW));
  assert.ok(text.includes('*Presión* (mmHg)') && text.includes('Promedio: ') && text.includes('134/85'));
  assert.ok(text.includes('*Medicinas*\nLosartán 50 mg'));
  assert.ok(!text.includes('undefined'));
});

test('a sheet without anything is empty, and says so by itself', () => {
  assert.deepEqual(sheetOf({ people: [rosa], readings: [] }, rosa, [], 'all', NOW), { who: 'Rosa <b>, de 13 años o más, diabetes', sections: [], takes: [] });
});
