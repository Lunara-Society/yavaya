import assert from 'node:assert/strict';
import { test } from 'node:test';
import { callLink, messageLink, planOpen, readContact, readPlan, type Plan } from './meeting.ts';

const HOUR = 3_600_000;
const SAVED = 1_800_000_000_000;
const plan: Plan = { title: 'Bicicleta', role: 'buyer', when: 'hoy a las 3', where: 'entrada del súper', contact: { name: 'Mamá', phone: '50588887777' }, savedAt: SAVED };

test('the contact reads from the server reply, and nothing else counts as one', () => {
  assert.deepEqual(readContact({ contact: { name: 'Mamá', phone: '50588887777' } }), { name: 'Mamá', phone: '50588887777' });
  assert.equal(readContact({ contact: null }), null);
  assert.equal(readContact({ contact: { name: 'Mamá' } }), null);
  assert.equal(readContact(null), null);
});

test('a kept plan reads back, and a broken one is no plan', () => {
  assert.deepEqual(readPlan(JSON.stringify(plan)), plan);
  assert.equal(readPlan('{not json'), null);
  assert.equal(readPlan(JSON.stringify({ ...plan, role: 'thief' })), null);
  assert.equal(readPlan(null), null);
});

test('the app asks how it went for the rest of the day, not forever', () => {
  assert.equal(planOpen(plan, SAVED + HOUR), true);
  assert.equal(planOpen(plan, SAVED + 13 * HOUR), false);
  assert.equal(planOpen(plan, SAVED - HOUR), false);
  assert.equal(planOpen(null, SAVED), false);
});

test('messages and calls go to the contact\u2019s own number', () => {
  assert.equal(messageLink(plan.contact, 'Hola'), 'https://wa.me/50588887777?text=Hola');
  assert.equal(callLink(plan.contact), 'tel:+50588887777');
});
