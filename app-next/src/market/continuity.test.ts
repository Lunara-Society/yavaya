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
