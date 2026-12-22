import assert from 'node:assert/strict';
import test from 'node:test';
import { captionOf, clockOf, GUIDED, piecesOf, shotAt, STARTS, typeOf } from './filmFacts.ts';

test('each shot is due when the one before it has been made, and then the member goes on alone', () => {
  assert.deepEqual(STARTS, [0, 4, 8]);
  assert.deepEqual([0, 3.9, 4, 7.9, 8, 13.9].map(shotAt), [0, 0, 1, 1, 2, 2]);
  assert.equal(GUIDED, 14);
  assert.equal(shotAt(14), null);
});

test('a video is cut into the pieces the server asks for: all full but the last', () => {
  assert.deepEqual(piecesOf(20, 8), [{ n: 1, from: 0, size: 8 }, { n: 2, from: 8, size: 8 }, { n: 3, from: 16, size: 4 }]);
  assert.deepEqual(piecesOf(16, 8).map((piece) => piece.size), [8, 8]);
  assert.deepEqual(piecesOf(5, 8), [{ n: 1, from: 0, size: 5 }]);
});

test('the kind of file is read from its ending', () => {
  assert.equal(typeOf('file:///cache/Camera/a1.mp4'), 'video/mp4');
  assert.equal(typeOf('content://media/IMG_0021.MOV?x=1'), 'video/quicktime');
  assert.equal(typeOf('content://media/external/video/17'), 'video/mp4');
});

test('what it says begins with what is sold and what it costs', () => {
  assert.equal(captionOf({ type: 'mercadito_listing', id: '1', title: 'Hamaca', price: 'C$ 1,850', image: null }), 'Hamaca · C$ 1,850');
  assert.equal(captionOf({ type: 'service_provider', id: '1', title: 'Mis servicios', price: null, image: null }), 'Mis servicios');
  assert.equal(captionOf(null), '');
  assert.equal(clockOf(67.4), '1:07');
});
