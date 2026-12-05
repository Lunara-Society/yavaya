/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: seconds and portal indexes */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOORS, INACTIVE_S, LOOKS, REST_S, STATES, floorId, floorOfDistrict, stateId, stateOfDistrict, studioNow } from './studio.ts';
import { PORTALS } from './portals.ts';

const at = (id: string) => PORTALS.findIndex((p) => p.id === id);

test('every district and Espacio Violeta has a state and a floor', () => {
  PORTALS.forEach((p) => {
    assert.ok(STATES.includes(stateOfDistrict(p.id)), p.id);
    assert.ok(FLOORS.includes(floorOfDistrict(p.id)), p.id);
  });
});

test('the floor follows the district: rings, routes, calm', () => {
  assert.equal(studioNow(0, at('mercadito'), 0, false).floor, floorId('rings'));
  assert.equal(studioNow(0, at('movilidad'), 0, false).floor, floorId('routes'));
  assert.equal(studioNow(0, at('hogar'), 0, false).floor, floorId('rings'));
  assert.equal(studioNow(0, at('community'), 0, false).floor, floorId('rings'));
  assert.equal(studioNow(0, at('violeta'), 0, false).state, stateId('relaxation'));
});

test('no district projects squares, rectangles or a web of lines on the floor (the owner, 5 Dec 2026)', () => {
  PORTALS.forEach((p) => {
    assert.notEqual(floorOfDistrict(p.id), 'grid', p.id);
    assert.notEqual(floorOfDistrict(p.id), 'plan', p.id);
    assert.notEqual(floorOfDistrict(p.id), 'network', p.id);
  });
});

test('Atlas is geographic with a map on the floor; Directo is quiet, with no projection', () => {
  assert.deepEqual(studioNow(1, at('mercadito'), 0, false), { state: stateId('geographic'), floor: floorId('map') });
  assert.deepEqual(studioNow(2, at('mercadito'), 0, false), { state: stateId('focus'), floor: floorId('none') });
});

test('left alone, the studio rests, then goes inactive, and the floor returns to darkness', () => {
  assert.deepEqual(studioNow(0, at('mercadito'), REST_S, false), { state: stateId('resting'), floor: floorId('none') });
  assert.deepEqual(studioNow(0, at('mercadito'), INACTIVE_S, false), { state: stateId('inactivity'), floor: floorId('none') });
});

test('urgency only when a real signal says so', () => {
  assert.notEqual(studioNow(0, at('work'), 0, false).state, stateId('urgency'));
  assert.equal(studioNow(0, at('work'), 0, true).state, stateId('urgency'));
});

test('every look is a sane set of light levels', () => {
  STATES.forEach((s) => {
    assert.equal(LOOKS[s].length, 4);
    LOOKS[s].forEach((v) => assert.ok(v >= 0 && v <= 1.5, `${s} ${v}`));
  });
  assert.ok(LOOKS.inactivity[0] < LOOKS.discovery[0], 'inactive is darker');
});
