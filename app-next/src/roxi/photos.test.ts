import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { MAX_SHOWN, forgetPhotos, rememberPhoto, shownPhotos } from './photos.ts';

const photo = (n: number) => ({ uri: `file:///p${n}.jpg`, name: `p${n}.jpg`, type: 'image/jpeg' });

beforeEach(forgetPhotos);

test('keeps the photos in the order shown, without repeats', () => {
  rememberPhoto(photo(1));
  rememberPhoto(photo(2));
  rememberPhoto(photo(1));
  assert.deepEqual(shownPhotos().map((p) => p.name), ['p2.jpg', 'p1.jpg']);
});

test('keeps no more than a listing can take, the newest', () => {
  for (let n = 1; n <= MAX_SHOWN + 2; n++) rememberPhoto(photo(n));
  assert.equal(shownPhotos().length, MAX_SHOWN);
  assert.equal(shownPhotos()[0]!.name, 'p3.jpg');
});

test('reading does not empty; forgetting does', () => {
  rememberPhoto(photo(1));
  shownPhotos();
  assert.equal(shownPhotos().length, 1);
  forgetPhotos();
  assert.equal(shownPhotos().length, 0);
});
