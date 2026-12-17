import { test } from 'node:test';
import assert from 'node:assert/strict';
import { after, anchor, arrivalMs, atSeam, retarget, segments } from './gesture.ts';
import { readFileSync } from 'node:fs';

test('all 16 districts can receive, exchange and release without replaying the intro', () => {
  for (let target = 0; target < 16; target++) {
    assert.equal(retarget('ready', target), 'receive');
    assert.equal(after('receive', target), 'hold');
    assert.equal(retarget('hold', target), 'exchange');
    assert.equal(after('exchange', target), 'hold');
    assert.equal(retarget('hold', null), 'lower');
    assert.equal(after('lower', null), 'ready');
  }
});

test('rapid taps update the destination, never reset the wrist mid-gesture', () => {
  assert.equal(retarget('receive', 4), 'receive');
  assert.equal(retarget('receive', null), 'receive');
  assert.equal(after('receive', null), 'lower');
  assert.equal(retarget('lower', 2), 'lower');
  assert.equal(after('lower', 5), 'receive');
  assert.equal(retarget('exchange', 11), 'exchange');
  assert.equal(after('exchange', null), 'lower');
  assert.equal(after('hold', 0), 'hold');
  assert.equal(after('ready', null), 'ready');
});

test('timing, seek guard and idle seams follow the rendered plate', () => {
  assert.equal(arrivalMs('receive', 0), 950);
  assert.equal(arrivalMs('exchange', 2.1), 675);
  assert.equal(arrivalMs('receive', 1.5), 335);
  assert(!atSeam('receive', 10));
  assert(atSeam('receive', 2.08));
  assert(!atSeam('hold', 2.08));
  const track: number[][] = JSON.parse(readFileSync('src/market/palm.json', 'utf8'));
  assert.equal(track.length, 720);
  for (const [start, end] of Object.values(segments)) {
    assert(start < end && end <= 12);
    for (const n of [start, end - 1 / 60]) {
      const p = anchor(track, n);
      assert(p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1);
    }
  }
  for (const [a,b] of [[125,240],[239,240],[431,240],[515,0],[719,0]]) {
    assert(Math.hypot(track[a][0]-track[b][0],track[a][1]-track[b][1]) < 1);
  }
});
