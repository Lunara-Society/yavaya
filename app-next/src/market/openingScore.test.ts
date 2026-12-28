import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openingBeats, openingClock, openingFit, type Beat } from './openingScore.ts';

test('the 24 fps earthquake builds, lands, settles and makes room for the line', () => {
  const frameIds = openingBeats.map(b=>b[0]);
  assert.equal(frameIds[0], 6);
  assert.deepEqual(frameIds.filter(f=>f>126), [191,207,223]);
  assert.equal(openingBeats.find(b=>b[0]===36)?.[1], 'Medium');
  const hits = openingBeats.filter(b=>b[2]).map(b=>b[2]??0);
  assert.deepEqual(hits.slice(0,3),[38,48,96]);
  assert.equal(openingBeats.find(b=>b[0]===91)?.[2], Math.max(...hits));
  for (const [index,[frame,,burst]] of openingBeats.entries()) {
    const until = (frameIds[index+1]??240) - frame;
    assert.ok(until*1000/24 > (burst??30) + 50);
  }
  assert.deepEqual(openingBeats.at(-1),[223,'Rigid']);
});

test('decoded playback hits each beat once at multiple update rates, including stalls', () => {
  for(const interval of [16,20,33,41,60,80]) {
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
  assert.equal(tick(1.5)?.[0],36);
  assert.equal(tick(.25),undefined);
  assert.equal(tick(1.50),undefined);
  assert.equal(tick(3.79)?.[0],91);
  assert.equal(tick(5.9),undefined);
  assert.equal(tick(7.2),undefined);
  assert.equal(tick(223/24)?.[0],223);
  assert.equal(tick(10),undefined);
  assert.equal(openingClock()(.25)?.[0],6);
});

test('fill common phone portraits without cropping the head on wider displays',()=>{
  for(const [w,h] of [[1080,2316],[1080,2400],[720,1280],[390,844]]) assert.equal(openingFit(w,h),'cover');
  for(const [w,h] of [[720,900],[1280,720],[280,900],[0,0]]) assert.equal(openingFit(w,h),'contain');
});
