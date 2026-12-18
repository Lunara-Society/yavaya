import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readMine, sortMine, type OwnListing } from './mine.ts';

const listing = (id: string, status: string, publishedAt: string): OwnListing => ({
  id, title: id, price: 'C$ 1', status, statusLabel: status, place: 'Managua', image: null, featured: false,
  publishedAt, renewedAt: null, renewableAt: null, actions: [], editPath: null,
});

test('a malformed reply reads as an empty list with no renew price', () => {
  assert.deepEqual(readMine(null), { items: [], renewCost: null });
  assert.deepEqual(readMine({ items: 'x', renew: { cost: 'free' } }), { items: [], renewCost: null });
});

test('an action this app does not know is never shown', () => {
  const page = readMine({ items: [{ ...listing('a', 'published', '2026-12-01'), actions: ['sold', 'teleport'] }], renew: { cost: 1 } });
  assert.deepEqual(page.items[0]?.actions, ['sold']);
  assert.equal(page.renewCost, 1);
});

test('live listings come first, newest first within each group', () => {
  const sorted = sortMine([
    listing('old-sold', 'sold', '2026-12-05'),
    listing('old-live', 'published', '2026-12-01'),
    listing('new-live', 'reserved', '2026-12-10'),
  ]);
  assert.deepEqual(sorted.map((i) => i.id), ['new-live', 'old-live', 'old-sold']);
});
