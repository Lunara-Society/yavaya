import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appointment, forRequest, order, priceOf, sumLines, validDay, type Quote, type Wanted } from './tradeFacts.ts';
import { screenForPath } from '../roxi/driver.ts';

test('requests, offers, decisions and reports have distinct destinations, guest links stay on web', () => {
  const id = '0f8fad5b-d9cb-469f-a165-70867728950e';
  assert.deepEqual(screenForPath('/lo-busco?q=reparar%20techo'), {
    kind: 'tool',
    district: 'mercado',
    tool: 'trade',
    with: 'new:reparar techo',
  });
  assert.deepEqual(screenForPath('/cotizaciones?focus=' + id), {
    kind: 'tool',
    district: 'negocios',
    tool: 'trade',
    with: 'quotes:' + id,
  });
  assert.deepEqual(screenForPath('/cotizaciones?focus=bad'), {
    kind: 'tool',
    district: 'negocios',
    tool: 'trade',
    with: 'quotes:',
  });
  assert.deepEqual(screenForPath('/mi-negocio/resultados'), {
    kind: 'tool',
    district: 'negocios',
    tool: 'trade',
    with: 'results',
  });
  assert.equal(screenForPath('/cotiza/secret'), null);
});
test('quote totals keep centavos, reject ambiguous grouping and unreasonable quantities', () => {
  assert.equal(priceOf('4,000.50'), 400050);
  assert.equal(priceOf('120,25'), 12025);
  for (const s of ['', '-1', '1,5', '1e9', '0.001', '1,20.00', '1000000000']) assert.equal(priceOf(s), 0);
  const row = { kind: 'labor' as const, quantity: '2', name: 'Trabajo', price: '120,25' };
  assert.equal(sumLines([row, { ...row, price: '4,000.50', quantity: '1' }]), 424100);
  assert.equal(sumLines([{ ...row, quantity: '1.5' }]), 0);
  assert.equal(sumLines([{ ...row, quantity: '9999', price: '900000000' }]), 0);
});
test('only real dates and appointments in the delivery window go to the server', () => {
  assert.equal(validDay('2027-02-29'), false);
  assert.equal(validDay('2028-02-29'), true);
  const now = Date.parse('2026-04-05T12:00Z');
  assert.ok(appointment('2026-04-07', '09:00', '2026-04-10', now));
  for (const [date, time] of [
    ['2026-04-01', '10:00'],
    ['2026-04-07', '25:00'],
    ['2026-04-15', '08:00'],
  ])
    assert.equal(appointment(date!, time!, '2026-04-10', now), null);
});
test('compare live proposals on one request by total and keep expired offers last', () => {
  const q = { requestId: 'a', totalMinor: 55, state: 'pending' } as Quote;
  assert.deepEqual(
    forRequest([q, { ...q, requestId: 'b' }, { ...q, totalMinor: 30 }, { ...q, expired: true, totalMinor: 12 }], {
      id: 'a',
    } as Wanted).map((x) => x.totalMinor),
    [30, 55, 12],
  );
  assert.equal(order(q), false);
  assert.equal(order({ ...q, state: 'accepted' }), true);
});
