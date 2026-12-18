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

import { attentionAtSeam, type IdleCue } from './idle.ts';
import { anticipationMs } from './gesture.ts';
import { bookmarkKey, markListing, markQuery, readMarks, toggleMark, type Bookmark } from './bookmarks.ts';

test('idle cues stop at two minutes and a touch cancels every subsequent cue', context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const events: IdleCue[] = [];
  const idle = quietPeriod(active => { if (active) events.push('jewel'); }, cue => events.push(cue));
  idle.reset(true);
  for (const expected of ['jewel','clock','attention','spark']) {
    const before = events.length;
    context.mock.timers.tick(29_999);
    assert.equal(events.length, before);
    context.mock.timers.tick(1);
    assert.equal(events.at(-1), expected);
  }
  context.mock.timers.tick(300_000);
  assert.equal(events.length, 4);
  idle.reset(true);
  context.mock.timers.tick(30_000);
  idle.reset(false);
  context.mock.timers.tick(150_000);
  assert.deepEqual(events, ['jewel','clock','attention','spark','jewel']);
  assert.equal(attentionAtSeam('hold'), 'hold');
  assert.equal(attentionAtSeam('ready'), 'ack');
  assert.equal(attentionAtSeam('exchange'), null);
});

test('a motion lead does not delay short redirects or move the catch frame', () => {
  assert.equal(anticipationMs(305), 0);
  for (const ms of [375,516,727,904,1070]) {
    const lead = anticipationMs(ms);
    assert(lead >= 0 && lead <= 72);
    assert.equal(lead + (ms-lead+110) * ((ms-lead)/(ms-lead+110)), ms);
  }
});

test('saved queries and listings are opt-in, bounded, removable and profile specific', () => {
  assert.equal(bookmarkKey(null,false), null);
  assert.notEqual(bookmarkKey(null,true),bookmarkKey('guest',false));
  assert.notEqual(bookmarkKey('a/b',false),bookmarkKey('a-2f-b',false));
  assert.equal(markQuery('  '), null);
  assert.equal(markListing('https://example.invalid','bad'), null);
  assert.deepEqual(readMarks('broken'), []);
  const search = markQuery('  café  ')!;
  const item = markListing('cafe-2','Café de Matagalpa')!;
  const saved = toggleMark([search], item)!;
  assert.deepEqual(readMarks(JSON.stringify([...saved, null, item])), [item,search]);
  assert.deepEqual(toggleMark(saved,item),[search]);
  const six = Array.from({length:6}, (_, i) => markQuery(String(i))) as Bookmark[];
  assert.equal(toggleMark(six, search),null);
});

test('the new portrait Santuario and the courier stay paired with their own offline media', () => {
  for (const [id,key,aspect] of [[1,'santuario',9/16],[5,'yavayago',1]] as const) {
    const district = showcases[id];
    assert.equal(district.key,key);
    assert.equal(district.aspect,aspect);
    const spec = readFileSync('src/market/showcase.ts','utf8').split("'" + district.title + "': {")[1].split('},')[0];
    assert.ok(spec.includes('films/'+key+'.mp4'));
    assert.ok(spec.includes('nexus/'+key+'.png'));
    const media = readFileSync('assets/districts/films/'+key+'.mp4');
    assert.equal(media.toString('ascii',4,8),'ftyp');
    assert(media.includes(Buffer.from('avc1')) && media.includes(Buffer.from('mp4a')));
    assert(media.indexOf('moov') < media.indexOf('mdat'));
  }
  const atlas = readFileSync('assets/districts/nexus/santuario.png');
  assert.equal(atlas.readUInt32BE(16),1024);
  assert.equal(atlas.readUInt32BE(20),1024);
  assert.equal(atlas[25],6);
});

import { contactPoint, createDirector } from './gesture.ts';

test('a tap stays fixed on the glass through the zoom and handles hit slop', () => {
  assert.deepEqual(contactPoint(281, 158, 90, 18, 54), {x:254,y:167});
  assert.deepEqual(contactPoint(281, 158, 90, -8, 93), {x:236,y:203});
  assert.deepEqual(contactPoint(281, 158, 90, NaN, NaN), {x:281,y:158});
});

test('switches during a blink or a turned gaze keep the current performance', () => {
  for (const frame of [takes.hold[0].start+76, takes.hold[1].start+140, takes.hold[2].start+112]) {
    for (const id of order) assert.equal(retarget('hold', id, frame), 'hold');
    assert.equal(retarget('hold', null, frame), 'lower');
  }
  for (const t of takes.hold) assert.equal(retarget('hold',1,t.end-3),'exchange');
});

test('natural holds vary the time between glances and a queued cue skips a duplicate glance', () => {
  const direct = createDirector();
  const holds = Array.from({length:40}, () => direct('hold',1));
  const gaps = new Set<number>();
  let last = -1;
  for (const [i,take] of holds.entries()) {
    if (i) assert.notEqual(take,holds[i-1]);
    if (take !== takes.hold[1]) continue;
    if (last >= 0) gaps.add(i-last);
    last = i;
  }
  assert.ok(gaps.size >= 3);
  assert.equal(nextIdleStep(true,'hold','hold',true),'normal');
  assert.equal(nextIdleStep(true,'hold','hold',false),'glance');
});

import { contacts, contactBeat, featherBox, featherVisible, nearestReach } from './reach.ts';

test('a tap by any fingertip chooses that reach on compact, normal and tall portraits', () => {
  for (const plate of [91, 152, 214, 325, 411, 576, 720]) {
    const box = featherBox(plate);
    assert.ok(box.width >= 48 && box.height >= 48);
    for (const [i, p] of contacts.entries()) {
      const x=p.x*plate/720-box.left, y=p.y*plate/720-box.top;
      assert.ok(x>=0 && y>=0 && x<=box.width && y<=box.height);
      const reach = nearestReach(plate,x,y);
      assert.equal(reach.take,i);
      assert.ok(Math.hypot(reach.hit.x-reach.end.x,reach.hit.y-reach.end.y)<.01);
    }
    assert.equal(nearestReach(plate,NaN,NaN).take,1);
    assert.equal(nearestReach(plate,box.width/2,-10).take,0);
    assert.equal(nearestReach(plate,box.width/2,box.height+1).take,2);
  }
});

test('the feather yields to an interruption, first paint, the voice and the other performances', () => {
  const live = {moving:true,firstFrame:true,ready:true,expanded:false,talking:false,welcoming:false,surprise:false};
  assert.equal(featherVisible(live),true);
  for (const [name,value] of Object.entries(live)) {
    assert.equal(featherVisible({...live,[name]: !value}),false,name);
  }
  assert.deepEqual([0,44,45,86,100,101,133,145,162].map(contactBeat),
    ['reach','reach','contact','contact','contact','district','district','return','return']);
});

test('the Guardian, feather and three distinct offline reaches use the measured film lengths', () => {
  const dir='assets/districts/nexus/';
  const png=readFileSync(dir+'feather.png');
  assert.equal(png.readUInt32BE(16),256);
  assert.equal(png[25],6);
  const films=['guardian','touch-up','touch','touch-down'].map(name=>readFileSync(dir+name+'.mp4'));
  for (const [index, film] of films.entries()) {
    assert.ok(film.includes(Buffer.from('avc1')) && film.includes(Buffer.from('mp4a')));
    assert.ok(film.indexOf('moov') < film.indexOf('mdat'));
    const sizes = film.indexOf('stsz');
    assert.ok(sizes>0);
    assert.equal(film.readUInt32BE(sizes+12),index === 0 ? 686 : 163);
    for (const prev of films.slice(0,index)) assert.ok(!prev.equals(film));
  }
});
