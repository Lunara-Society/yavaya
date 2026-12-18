import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listingBrief } from './brief.ts';

const listing = {
  title: 'Bici de montaña', description: 'Bien cuidada.\n\nFrenos de disco.', price: 'Q 1,800', category: 'Deportes',
  condition: 'Usado', place: 'Antigua Guatemala', url: 'https://yavaya.lat/mercadito/x', seller: { displayName: 'Ana', phoneVerified: true },
};

test('carries the facts Roxi may answer from', () => {
  const brief = listingBrief(listing);
  for (const fact of ['Bici de montaña', 'Q 1,800', 'Usado', 'Deportes', 'Antigua Guatemala', 'Ana', 'phone verified', listing.url]) {
    assert.ok(brief.includes(fact), fact);
  }
  assert.ok(brief.includes('"Bien cuidada. Frenos de disco."'), 'description flattened and quoted');
});

test("a long description is cut, so a seller's text cannot crowd out her rules", () => {
  const brief = listingBrief({ ...listing, description: 'x'.repeat(5000) });
  assert.ok(brief.length < 2000);
  assert.ok(brief.endsWith('say so calmly.'));
});
