import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shareTrip } from './tripFacts.ts';

const trip = { km: 90, perGallon: 45, gallon: 180, extra: 40, riders: 3, driverPays: true };
test('fuel, tolls and an even share', () => {
  assert.deepEqual(shareTrip(trip), { fuel: 360, total: 400, payers: 4, each: 100 });
  assert.equal(shareTrip({ ...trip, driverPays: false }).each, 134);
});
test('nobody aboard, nothing to share', () => {
  assert.equal(shareTrip({ ...trip, riders: 0, driverPays: false }).each, 0);
});
