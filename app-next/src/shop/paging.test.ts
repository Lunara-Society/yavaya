import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addPage, readPage, type ShopItem } from './paging.ts';

const item = (id: string): ShopItem => ({ id, title: id, detail: '$ 1', place: null, image: null, path: `/mercadito/${id}`, featured: false, at: '' });

test('a new page adds its listings after the ones shown', () => {
  assert.deepEqual(addPage([item('a')], [item('b'), item('c')]).map((i) => i.id), ['a', 'b', 'c']);
});

test('a listing that moved pages while scrolling is not shown twice', () => {
  assert.deepEqual(addPage([item('a'), item('b')], [item('b'), item('c')]).map((i) => i.id), ['a', 'b', 'c']);
});

test('a malformed reply reads as an empty last page', () => {
  assert.deepEqual(readPage(null), { items: [], hasMore: false, page: 1 });
  assert.deepEqual(readPage({ items: 'x', hasMore: 'yes' }), { items: [], hasMore: false, page: 1 });
});
