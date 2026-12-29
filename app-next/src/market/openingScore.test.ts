import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openingBeats, openingClock, openingFit, studioCue, type Beat } from './openingScore.ts';

test('the Panama Canal studio film has one light pulse at the fingertip sound', () => {
  assert.deepEqual(openingBeats, [[221, 'Light']]);
  const tick = openingClock();
  for (let frame = 0; frame < 221; frame++) assert.equal(tick(frame / 24), undefined);
  assert.deepEqual(tick(221 / 24), [221, 'Light']);
  assert.equal(tick(9.4), undefined);
  assert.equal(tick(10), undefined);
});

test('decoded playback hits each beat once at multiple update rates, including stalls', () => {
  for(const interval of [16,20,33,40,41,60,80]) {
    const tick=openingClock();
    const hits: Beat[]=[];
    for(let ms=0;ms<=10000;ms+=interval){
      const beat=tick(ms/1000);
      if(beat) {
        assert.ok(Math.abs(ms/1000 - beat[0]/24)<.09);
        hits.push(beat);
      }
      assert.equal(tick(ms/1000),undefined);
    }
    assert.deepEqual(hits,openingBeats);
  }
});

test('late, duplicate, invalid and reordered progress never dump old effects',()=>{
  const tick=openingClock();
  for (const invalid of [NaN,Infinity,-1]) assert.equal(tick(invalid),undefined);
  assert.equal(tick(9.18),undefined);
  assert.equal(tick(9.6),undefined);
  assert.equal(tick(9.21),undefined);
  assert.equal(tick(10),undefined);
  const replay = openingClock();
  assert.deepEqual(replay(9.21),[221,'Light']);
  assert.equal(replay(9.1),undefined);
  assert.equal(replay(9.21),undefined);
});

test('fill common phone portraits without cropping the head on wider displays',()=>{
  for(const [w,h] of [[1080,2316],[1080,2400],[720,1280],[390,844]]) assert.equal(openingFit(w,h),'cover');
  for(const [w,h] of [[720,900],[1280,720],[280,900],[0,0]]) assert.equal(openingFit(w,h),'contain');
});

test('warm during the speech and reveal during the black tail after the impact',()=>{
  for(const seconds of [-1,NaN,Infinity,0,6.99]) assert.equal(studioCue(seconds),0);
  for(const seconds of [7,8.8,221/24,229/24]) assert.equal(studioCue(seconds),1);
  for(const seconds of [230/24,9.7,10]) assert.equal(studioCue(seconds),2);
});
