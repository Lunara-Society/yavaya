import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entrance, framing, scaleOf, scene, signature } from './continuity.ts';
import { after, attention, families, retarget, takes, type Pose } from './gesture.ts';

test('return visits take the short path, reduced motion goes straight to the controls', () => {
  assert.equal(entrance(false,false),'guardian');
  assert.equal(entrance(true,false),'quick');
  assert.equal(entrance(false,true),'open');
  assert.equal(entrance(true,true),'open');
});

test('permission denial, a completed call and cancellation preserve every selection', () => {
  for (const id of [null,...families.map((_, i) => i)]) {
    const initial = scene('idle',id);
    for (const phase of ['starting','live'] as const) {
      const during = scene(phase,id);
      assert.deepEqual(during, {calling:true,hand:null,action:'end'});
      assert.deepEqual(scene('idle',id),initial);
    }
    assert.equal(initial.hand,id);
    assert.equal(initial.action,id === 0 ? 'products' : id === null ? 'choose' : 'preview');
  }
});

test('every interrupted gesture reaches eye contact and restores the correct hand pose', () => {
  for (const pose of Object.keys(takes) as Pose[]) {
    for (const id of [null,...families.map((_, i) => i)]) {
      let next = retarget(pose,null);
      for (let i=0;i<3;i++) next = attention(after(next,null),true,false);
      assert.equal(next,'listen');
      assert.equal(attention(after(next,null),true,true),'ack');
      const returned = retarget(next,id);
      assert.equal(after(returned,id),id === null ? 'ready' : 'hold');
    }
  }
});

test('portrait and safe-inset layouts keep the entire boot and crown visible', () => {
  for (const [width,h] of [[320,300],[384,542],[412,583],[640,1050],[290,126]]) {
    const box=framing(width,h);
    assert(box.top+box.height*.944 < h);
    assert(box.top+box.height*.096 > 0);
    assert(box.left>=0 && box.plate<=width);
    assert(Math.abs(box.height/box.plate-16/9)<1e-5);
  }
});

test('all sixteen districts have distinct paths and fit in the palm composition', () => {
  const ids=families.map((_,i)=>i);
  assert.equal(new Set(ids.map(i=>JSON.stringify(signature(i)))).size,16);
  for (const id of ids) assert(scaleOf(id) > .30 && scaleOf(id) <= .33);
});

import { quietPeriod, nextIdleStep } from './idle.ts';
import { flightOrigin, order, strip, slots } from './rail.ts';
import { focusDistrict, showcases, type Focus } from './showcase.ts';
import { readFileSync } from 'node:fs';

test('each quiet period needs 30 uninterrupted seconds and only plays once', context => {
  context.mock.timers.enable({apis: ['setTimeout']});
  const events: number[] = [];
  const idle = quietPeriod(ready => { if (ready) events.push(1); });
  idle.reset(true);
  context.mock.timers.tick(29999);
  assert.equal(events.length, 0);
  idle.reset(true);
  context.mock.timers.tick(29999);
  assert.equal(events.length, 0);
  context.mock.timers.tick(1);
  context.mock.timers.tick(90000);
  assert.equal(events.length, 1);
  idle.reset(true);
  context.mock.timers.tick(28000);
  idle.reset(false);
  context.mock.timers.tick(80000);
  assert.equal(events.length, 1);
  idle.reset(true);
  context.mock.timers.tick(30000);
  assert.equal(events.length, 2);
  idle.reset(true);
  idle.stop();
  context.mock.timers.tick(31000);
  assert.equal(events.length, 2);
});

test('the chest uses the glance at a seam, with a lift when empty and no immediate repeat', () => {
  assert.equal(nextIdleStep(true,'ready','ready'),'lift');
  assert.equal(nextIdleStep(true,'lower','receive'),'glance');
  assert.equal(nextIdleStep(true,'hold','hold'),'glance');
  assert.equal(nextIdleStep(false,'hold','hold'),'normal');
  assert.equal(nextIdleStep(false,'lower','receive'),'normal');
  assert.equal(nextIdleStep(true,'listen','ready'),'normal');
  assert(takes.hold[1].end - takes.hold[1].start > 185);
});

test('departure uses the visible slot, including wraparound and drags between stops', () => {
  assert.deepEqual(order.slice(0,3), [0,10,5]);
  for (let start=0; start <= strip.length - slots; start++) {
    for (let index=start; index<start+slots; index++) {
      assert.equal(flightOrigin(index, start), (index - start + .5) / slots);
    }
  }
  assert.equal(flightOrigin(9,8.5), 1/3);
  assert.equal(flightOrigin(1,3), 0);
  assert.equal(flightOrigin(5,1), 1);
});

test('resume presents the saved district without launching a film or hijacking an open one', () => {
  const start: Focus = {id:0,phase:'hand'};
  for (const id of order) {
    const event = {id, type:'resume'} as const;
    assert.deepEqual(focusDistrict(start, event), {id, phase:'hand'});
    assert.deepEqual(focusDistrict({id:0,phase:'film'},event), {id:0,phase:'film'});
  }
  assert.equal(focusDistrict(start, {id:-1,type:'resume'}), start);
});

test('the 16 contact sheets and idle sheet have complete square RGBA frames', () => {
  const code = readFileSync('src/market/showcase.ts', 'utf8');
  const check = (path:string, side:number) => {
    const data=readFileSync('assets/districts/nexus/'+path+'.png');
    assert.equal(data.toString('ascii',1,4),'PNG');
    assert.equal(data.readUInt32BE(16),side * 208);
    assert.equal(data.readUInt32BE(20),side * 208);
    assert.equal(data[25],6);
  };
  for(const {key,title} of showcases){
    assert.ok(code.split("'" + title + "': {")[1].split('},')[0].includes('/arrivals/'+key+'.png'));
    check('arrivals/'+key,4);
  }
  check('jewel',8);
});
