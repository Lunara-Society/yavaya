import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBook, readPage, reminderLink, type Person } from './fiado.ts';

const person = (extra: Partial<Person> = {}): Person => ({ id: 'p1', name: 'Don Julio', phone: '50588887777', balances: [], lastDay: null, ...extra });
const words = (name: string, amount: string) => `Hola ${name}, tienes pendiente ${amount}.`;

test('a malformed reply reads as an empty book', () => {
  assert.deepEqual(readBook(null), { people: [], owed: [], currency: null });
  assert.deepEqual(readBook({ people: [{ id: 1 }], owed: 'x' }), { people: [], owed: [], currency: null });
});

test('a reply reads as people with their balances, and bad lines are dropped', () => {
  const book = readBook({ currency: 'NIO', owed: [{ currency: 'NIO', amount: 1300, label: 'C$ 1,300' }], people: [{ id: 'p1', name: 'Ana', phone: null, balances: [{ currency: 'NIO', amount: 1300, label: 'C$ 1,300' }, { amount: 'x' }], lastDay: '2026-12-18' }] });
  assert.equal(book.currency, 'NIO');
  assert.deepEqual(book.people[0]!.balances, [{ currency: 'NIO', amount: 1300, label: 'C$ 1,300' }]);
  const page = readPage({ person: { id: 'p1', name: 'Ana' }, lines: [{ id: 'l1', kind: 'paid_to_me', label: 'C$ 500', day: '2026-12-18', voided: true }, { id: 'l2', kind: 'sale', label: 'x', day: 'y' }] });
  assert.deepEqual(page?.lines, [{ id: 'l1', kind: 'paid_to_me', label: 'C$ 500', day: '2026-12-18', note: '', voided: true }]);
  assert.equal(readPage({ lines: [] }), null);
});

test('the reminder goes to their own number with the amount, and only when they owe', () => {
  const owes = person({ balances: [{ currency: 'NIO', amount: 1300, label: 'C$ 1,300' }] });
  assert.equal(reminderLink(owes, words), `https://wa.me/50588887777?text=${encodeURIComponent('Hola Don Julio, tienes pendiente C$ 1,300.')}`);
  assert.equal(reminderLink(person({ balances: [{ currency: 'NIO', amount: -50, label: 'C$ 50' }] }), words), null);
  assert.equal(reminderLink({ ...owes, phone: null }, words), null);
});
