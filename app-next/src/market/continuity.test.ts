import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceArrival, homeLayout, entrance, framing, scaleOf, scene, signature } from './continuity.ts';
import { after, attention, families, retarget, takes, type Pose } from './gesture.ts';

test('an eligible cold start outside the playback window begins with the full-screen Roxi opening', () => {
  for (const mode of [null,'auto','full']) {
    for(let i=0;i<3;i++)assert.equal(entrance(false,false,mode),'opening');
    assert.equal(entrance(true,false,mode),'open');
    assert.equal(entrance(false,true,mode),'open');
  }
  assert.equal(entrance(false,false,'direct'),'open');
  // A launch within the window goes straight to the stage.
  assert.equal(entrance(false,false,null,true),'open');
});

test('the opening cuts on frame 228 with a 9.5-second stereo master and a fast-start header', () => {
  const clip = readFileSync('assets/districts/nexus/roxi-opening.mp4');
  const size = clip.indexOf('stsz');
  const header = clip.indexOf('mvhd');
  assert.ok(size > 0 && header > 0 && header < clip.indexOf('mdat'));
  assert.equal(clip.readUInt32BE(size + 12), 228);
  assert.equal(clip.readUInt32BE(header + 20) / clip.readUInt32BE(header + 16), 9.5);
  const avc = clip.indexOf('avc1', clip.indexOf('stsd'));
  assert.deepEqual([clip.readUInt16BE(avc + 28), clip.readUInt16BE(avc + 30)], [720, 1280]);
  assert.equal(clip.readUInt16BE(clip.indexOf('mp4a') + 20), 2);
});

test('the final pulse hands control directly to the measured home with no second film', () => {
  const initial = entrance(false, false, 'full');
  assert.deepEqual(homeLayout(initial), {covered:true, replaying:false, live:false});
  const next = advanceArrival(initial, 'opening');
  assert.equal(next, 'open');
  assert.deepEqual(homeLayout(next), {covered:false, replaying:false, live:true});
  assert.deepEqual(scene('idle', 0), {calling:false, hand:0, action:'products'});
});

test('manual replays stay available and stale callbacks cannot interrupt another scene', () => {
  for (const film of ['opening','guardian','obsidiana'] as const) {
    for (const state of ['pending','open','opening','guardian','obsidiana'] as const) {
      assert.equal(advanceArrival(state, film), state === film ? 'open' : state);
    }
    if (film !== 'opening') {
      assert.deepEqual(homeLayout(film), {covered:false, replaying:true, live:false});
    }
  }
});

test('the offline Obsidiana clip has 720 video samples, stereo audio and a streaming header', () => {
  const clip = readFileSync('assets/districts/nexus/obsidiana.mp4');
  const size = clip.indexOf('stsz');
  assert.ok(size > 0 && clip.indexOf('moov') > 0 && clip.indexOf('moov') < clip.indexOf('mdat'));
  assert.equal(clip.readUInt32BE(size + 12),720);
  const avc = clip.indexOf('avc1',clip.indexOf('stsd'));
  assert.ok(avc > 0);
  assert.deepEqual([clip.readUInt16BE(avc + 28),clip.readUInt16BE(avc + 30)],[1080,1920]);
  const aac = clip.indexOf('mp4a');
  assert.ok(aac > 0);
  assert.equal(clip.readUInt16BE(aac + 20),2);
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

import { quietPeriod, mayIdle, programmes, performanceFor, type IdleState } from './idle.ts';
import { flightOrigin, order, strip, slots } from './rail.ts';
import { focusDistrict, showcases, type Focus } from './showcase.ts';
import { readFileSync } from 'node:fs';

test('one check at 20 seconds, the first main-stage performance at 30 seconds total', context=>{
  context.mock.timers.enable({apis:['setTimeout','Date'],now:1000});
  const events:IdleState[]=[];
  const clock=quietPeriod(value=>{if(value)events.push(value);});
  const tick=(ms:number)=>context.mock.timers.tick(ms);
  clock.reset(true);
  tick(19999);
  assert.deepEqual(events,[]);
  tick(1);
  assert.deepEqual(events,['check']);
  tick(3600);
  assert.equal(events.at(-1),'quiet');
  tick(6399);
  assert.equal(events.at(-1),'quiet');
  tick(1);
  assert.equal(events.at(-1),'hombro');
  for(const cue of ['temporal','fuga','foto','noche','sleep']){
    tick(29999);
    assert.notEqual(events.at(-1),cue);
    tick(1);
    assert.equal(events.at(-1),cue);
  }
  tick(3600000);
  assert.equal(events.length,8);
  assert.equal(events.filter(x=>x==='check').length,1);
  for(const s of ['check','quiet','sleep',null] as const)assert.equal(performanceFor(s),null);
});

test('touch, blur, manual activity and background cancel all pending cues',context=>{
  context.mock.timers.enable({apis:['setTimeout','Date'],now:1000});
  const events:IdleState[]=[];
  const clock=quietPeriod(v=>events.push(v));
  for(const ms of [19999,20001,29100,30000,36200,63400]){
    clock.reset(true);
    for(let i=0;i<ms;i+=100)context.mock.timers.tick(Math.min(100,ms-i));
    clock.reset(false);
    const count=events.length;
    context.mock.timers.tick(600000);
    assert.equal(events.length,count);
    assert.equal(events.at(-1),null);
  }
  clock.reset(true);
  context.mock.timers.tick(19999);
  clock.reset(true);
  context.mock.timers.tick(19999);
  assert.equal(events.at(-1),null);
  context.mock.timers.tick(1);
  assert.equal(events.at(-1),'check');
  clock.stop();
  context.mock.timers.tick(90000);
  assert.equal(events.at(-1),'check');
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

import { anticipationMs } from './gesture.ts';
import { bookmarkKey, markListing, markQuery, readMarks, toggleMark, type Bookmark } from './bookmarks.ts';

test('no idle check during greetings, phone calls, screen use, shopping, navigation or accessibility modes',()=>{
  const normal={home:true,opening:false,expanded:false,calling:false,speaking:false,notice:false,
    watching:false,still:false,reader:false};
  assert.ok(mayIdle(normal));
  for(const key of Object.keys(normal) as (keyof typeof normal)[]){
    assert.equal(mayIdle({...normal,[key]:!normal[key]}),false,key);
  }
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

test('natural holds vary the time between glances', () => {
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

import { glassBox, readReel, localPath, cues, reachOpacity, reachWindow } from './glass.ts';

test('Mirador stays on viewer left with the head, jacket, feet and all 16 palm objects clear',()=>{
  for (const [width,height] of [[290,184],[320,295],[360,452],[384,520],[412,582],[480,690],[640,965]]) {
    for (const aspect of [9/16,1,16/9,2.4,.35]) for (const product of [false,true]) {
      const box=glassBox({width,height,y:50},aspect,product);
      const {body}=box;
      assert(box.left>0 && box.top >= 50);
      assert(box.left+box.width < body.left + body.plate*.19);
      assert(box.top+box.height+76 <= height+50);
      assert(body.height*.1 + body.top > 0 && box.floor < height+50);
      for(let id=0;id<16;id++) {
        assert(body.left + body.plate*(.827-scaleOf(id)/2) > width*.5);
        assert(body.left + body.plate*(.827+scaleOf(id)/2) < width);
      }
    }
  }
});

test('home keeps server order, a different district or expired switch never supplies stale actions',()=>{
  const film={kind:'film',district:'mercadito',title:'Mercadito',media:{sd:'/video/mercadito-v1-720.mp4',poster:'/guide/a.jpg'}};
  const offer={kind:'video',id:'a-1',ai:true,district:'mercadito',page:'/mirador/v/a-1',creator:{name:'N'},
    caption:'A',width:720,height:1280,media:{high:'/mirador/media/a-1/720.mp4?v=2',low:'/mirador/media/a-1/360.mp4'},
    action:{kind:'order',label:'Pedir',page:'/mirador/v/a-1',whatsapp:'https://wa.me/50511111111?text=Hola',signIn:false}};
  const payload={ok:true,district:null,items:[offer,film]};
  const home=readReel(payload,null,true);
  assert.deepEqual(home.map(c=>c.id),['a-1',null]);
  assert.equal(home[0].ai,true);
  assert.equal(home[0].title, 'A');
  assert.equal(home[0].byline, 'N');
  const withoutCaption=readReel({...payload,items:[{...offer,caption:'',place:'Granada'}]},null,false)[0];
  assert.equal(withoutCaption.title,'N');
  assert.equal(withoutCaption.byline,'Granada');
  assert.equal(home[0].aspect,9/16);
  assert.equal(home[1].aspect,16/9);
  assert.equal(home[0].action?.whatsapp,offer.action.whatsapp);
  assert.equal(readReel(payload,null,false)[0].action?.whatsapp,null);
  assert.deepEqual(readReel(payload,'services',true),[]);
  assert.deepEqual(readReel({ok:false,...{items:[offer]}},null,true),[]);
  assert.deepEqual(readReel({ok:true,district:null,items:[]},null,true),[]);
  const local={ok:true,district:'mercadito',items:[film,offer]};
  assert.deepEqual(readReel(local,'mercadito',true).map(c=>c.id),[null,'a-1']);
  for(const kind of ['order','want','help','interest','service']) {
    const item={...offer,action:{...offer.action,kind,whatsapp:'https://wa.me.bad/123?text=bad'}};
    const action=readReel({...payload,items:[item]},null,true)[0].action;
    assert.equal(action?.kind,kind);
    assert.equal(action?.whatsapp,null);
  }
});

test('the player accepts only local media and action pages and ignores malformed rows',()=>{
  for(const raw of ['//host','https://host/','/../feed','/a/%2e%2e/b','/\\host','/a\n//b','javascript:x']) assert.equal(localPath(raw),null);
  assert.equal(localPath('/mercadito/item?q=a%20b'),'/mercadito/item?q=a%20b');
  assert.deepEqual(readReel({ok:true,district:null,items:[null,{},false,{kind:'film',media:{sd:'/api/test'}}]},null,true),[]);
});

test('screen captions accept WebVTT identifiers, CRLF and cue positions',()=>{
  const sheet='WEBVTT\r\n\r\n1\r\n00:00:01.000 --> 00:00:03.220 align:center\r\n<b>Hola</b>\r\n\r\n00:03.500 --> 00:04.000\r\nOtra vez';
  assert.deepEqual(cues(sheet),[{from:1,to:3.22,text:'Hola'},{from:3.5,to:4,text:'Otra vez'}]);
});

test('Mirador switches between opaque takes only on matching poses, never fading Roxi', () => {
  for(let tick=0; tick<=600; tick++) {
    const frame=tick/4;
    assert.equal(reachOpacity(frame,false),0);
    const visible=reachOpacity(frame,true);
    assert(visible===0 || visible===1);
    if(frame<1 || frame>=137) assert.equal(visible,0);
    if(frame>=5 && frame<=133) assert.equal(visible,1);
  }
  assert.equal(reachOpacity(NaN,true),0);
});

test('the Mirador window covers the moving arm without replacing the face, zipper, far hand or boots', () => {
  for(const scale of [.15,.25,.333,.5,1,1.5]) {
    const crop=reachWindow(720*scale,1280*scale);
    const covers=(x:number,y:number)=>x*scale<crop.width && y*scale>=crop.top && y*scale<crop.top+crop.height;
    for(const [x,y] of [[182,342],[40,411],[208,474],[180,762]]) assert(covers(x,y));
    for(const [x,y] of [[290,236],[325,533],[590,454],[180,1140]]) assert(!covers(x,y));
  }
});

test('the separate Mirador performance includes picture, sound and a matching lighting pass',()=>{
  const root='assets/districts/nexus/mirador-';
  const take=readFileSync(root+'reach.mp4');
  assert(take.includes('avc1') && take.includes('mp4a') && take.indexOf('moov') < take.indexOf('mdat'));
  const mask=readFileSync(root+'rim.png');
  assert.equal(mask.readUInt32BE(16),360);
  assert.equal(mask.readUInt32BE(20),640);
});

import { aperture } from './glass.ts';
test('the glass never leaves the stage while the finger pulls the contact edge inward',()=>{
  for (const width of [290,320,360,384,412,480,640]) {
    const box = glassBox({width,height:width*1.37,y:50},9/16,false);
    for (let i=0;i<=100;i++) {
      const fraction = i/100;
      const index = box.body.left + box.body.plate * (149.75-109.29*fraction)/720;
      const active = aperture(box.left,index,box.width,fraction);
      assert(active.left>=box.left);
      assert(active.width>0);
      assert(Math.abs(active.left+active.width-index)<.0001);
    }
  }
});

import { cues as performances,palmProgress,stageMode,voiceIntent } from './performance.ts';
import {camera,daylight,flatten,locate,nearest,reelPath,searchPlaces,type Place} from './geography.ts';
import {screenPlayback} from './playback.ts';

test('all former studio performances remain available inline with additional scenes',()=>{
  const all=new Set(programmes.flat());
  assert.deepEqual(all,new Set(performances));
  for(const row of programmes){
    assert.equal(row.length,5);
    assert.equal(new Set(row).size,5);
    for(const item of row)assert.equal(performanceFor(item),item);
  }
  for(const name of ['mariposa','orbita','lluvia','sillon']){
    const bytes=readFileSync('assets/districts/nocturna/'+name+'.mp4');
    assert.ok(bytes.indexOf('moov')>0 && bytes.indexOf('moov')<bytes.indexOf('mdat'));
    assert.equal(bytes.readUInt32BE(bytes.indexOf('stsz')+12),name==='sillon'?255:215);
  }
});

test('an interrupted first performance rotates, an aborted wait does not',context=>{
  context.mock.timers.enable({apis:['setTimeout','Date'],now:1000});
  const shown:IdleState[]=[];
  const clock=quietPeriod(v=>{if(performanceFor(v))shown.push(v);});
  for(let i=0;i<=programmes.length;i++){
    clock.reset(true);
    context.mock.timers.tick(1000);
    clock.reset(true);
    context.mock.timers.tick(20000);
    context.mock.timers.tick(3600);
    context.mock.timers.tick(6400);
    assert.equal(shown.at(-1),programmes[i%programmes.length][0]);
  }
});

test('the palm lights follow playback and finish before the release',()=>{
  assert.equal(palmProgress(0),0);
  assert.equal(palmProgress(1.8),0);
  assert.ok(palmProgress(3)>.3 && palmProgress(3)<.5);
  assert.equal(palmProgress(5),1);
});
test('leaving home preserves manual pause and mute and never plays in the background',()=>{
  const a=stageMode(null,false,false);
  assert.ok(!a.home);
  assert.equal(stageMode(null,true,true).home,false);
  assert.equal(stageMode('atlas',true,false).home,false);
  for(const paused of [true,false])for(const muted of [true,false]){
    const state={paused,muted,sound:true,screenReader:false,readerChose:false,speaking:false,error:false,ended:false};
    const away=screenPlayback({...state,active:a.home});
    assert.equal(away.motion,false);assert.equal(away.audible,false);
    const home=screenPlayback({...state,active:stageMode(null,true,false).home});
    assert.equal(home.motion,!paused);assert.equal(home.audible,!paused&&!muted);
  }
});
test('voice shortcuts require complete commands',()=>{
  assert.equal(voiceIntent('Roxi, abre el Mirador, por favor.'),'mirador');
  assert.equal(voiceIntent('Abre el Atlas'),'atlas');
  assert.equal(voiceIntent('Enfoca a Roxi'),'roxi');
  assert.equal(voiceIntent('No abras el Mirador'),null);
  assert.equal(voiceIntent('¿Quién abre el Atlas en tu casa?'),null);
});
test('Atlas resolves accents, distinguishes country and projects the selected point',()=>{
  const a:Place[]=[['na.mx.jal.santa','Santa Ana',205000,-1030000],
    ['ca.sv.sa.santa-ana','Santa Ana',139000,-896000],['ca.ni.gr.nandaime','Nandaime',117570,-860529]];
  assert.equal(flatten(' León '),'leon');
  assert.equal(searchPlaces(a,'santa','SV')[0],a[1]);
  assert.equal(searchPlaces(a,'anda','NI')[0],a[2]);
  for(const p of a)for(const z of [1,1.5,3,5]){
    const v=camera(p,z),{x,y}=locate(p);
    assert.ok(v.left+z*x>=0&&v.left+z*x<=1&&v.top+z*y>=0&&v.top+z*y<=1);
    assert.equal(nearest(a,x,y,z),p);
  }
  assert.equal(nearest(a,0,1,5),undefined);
});
test('place and district are independent and local time follows the phone',()=>{
  assert.equal(reelPath(null),'/api/mirador/screen');
  assert.equal(reelPath(null,'ca.ni.gr.nandaime'),'/api/mirador/screen?place=ca.ni.gr.nandaime');
  assert.equal(reelPath('mercadito','ca.ni.gr.nandaime'),'/api/mirador/screen?district=mercadito&place=ca.ni.gr.nandaime');
  assert.deepEqual([4,5,11,12,18,19].map(daylight),['night','morning','morning','afternoon','afternoon','night']);
});

import { buttonHeight, edgeInset, homeBar, railArt, railHeight } from './homeBar.ts';
test('the home bar keeps all actions reachable as the screen turns off or selection changes',()=>{
  assert.deepEqual(homeBar(360,1,true).map(r=>r.map(b=>b.key)),[['districts','atlas','fiado','screen','film']]);
  assert.deepEqual(homeBar(320,1,true).map(r=>r.map(b=>b.key)),[['districts','atlas','fiado','screen','film']]);
  assert.deepEqual(homeBar(360,1,false).flat().map(b=>b.key),['districts','atlas','fiado']);
  assert.ok(homeBar(360,1,true)[0].every(b=>b.short));
  assert.ok(homeBar(480,1,true)[0].every(b=>!b.short));
  assert.deepEqual(homeBar(320,1.5,true).map(r=>r.map(b=>b.key)),[['districts','atlas','fiado'],['screen','film']]);
});
test('larger district artwork fits the three tiles and gives height back on compact phones',()=>{
  assert.equal(railArt(360,780,1), 76);
  assert.equal(railArt(360,640,1), 63);
  assert.equal(railArt(412,860,1.5), 63);
  for (const width of [280,320,360,384,412,480,640]) for (const height of [568,640,720,780,820,900]) {
    for (const scale of [1,1.15,1.3,1.5,2]) {
      const art=railArt(width,height,scale);
      assert(art+8 < width / 3);
      const stage = height-64-50-56-66-buttonHeight*homeBar(width,scale,true).length-railHeight(scale,art);
      const frame=framing(width,stage);
      assert(stage>0 && frame.top+frame.height*.944<stage);
    }
  }
});

test('all shortcuts have full touch targets and the label row clears the stage at larger text sizes',()=>{
  for(const w of [280,320,360,384,412,480,640])for(const scale of [.85,1,1.15,1.3,1.5,2]){
    for(const selected of [true,false]){
      const rows=homeBar(w,scale,selected);
      assert.ok(rows.length<=2 && rows.length>0);
      for(const row of rows){
        const total=row.reduce((n,b)=>n+b.weight,0);
        for(const b of row)assert.ok((w-edgeInset*2)*b.weight/total>=48);
      }
      assert.ok(buttonHeight>=48 && railHeight(scale)>=71+24*scale);
      const stageHeight=620-50-66-rows.length*buttonHeight-railHeight(scale);
      const frame=framing(w,stageHeight);
      assert.ok(frame.top+frame.height*.944<stageHeight);
    }
  }
});

import { cueHit, isWorld, nextWorld, renderPolicy, secretAt, slowFrames, worlds, worldOpacity, wrapFrame } from './aurora.ts';
import { around, locationUpdate, townDistance } from './geography.ts';

test('voice shortcuts for the encounter still work in the home stage',()=>{
  assert.equal(performances[0],'bond');
  assert.equal(new Set(performances).size,33);
  assert.equal(voiceIntent('Roxi, mostrame el vínculo'),'roxi');
  assert.equal(voiceIntent('El guardián con Roxi me encanta'),null);
  assert.deepEqual([0,1,2,3].map(secretAt),['eclipse','stars','quill','eclipse']);
});
test('touch feedback uses a short decoder window at the landing, knock and thank you',()=>{
  for(const [name,mark] of [['bond',2.46],['heart',1.49],['thanks',1.53]] as const){
    assert.equal(cueHit(name,mark-.001),false);
    assert.equal(cueHit(name,mark+.02),true);
    assert.equal(cueHit(name,mark+.33),false);
  }
  assert.equal(cueHit('listen',1.63),false);
});
test('the six worlds cover all angles and the palm is empty before and after the gesture',()=>{
  assert.equal(worlds.length,6);
  for(const name of worlds){
    assert.ok(showcases.some(item=>item.key===name));
    assert.ok(isWorld(name));
    assert.notEqual(nextWorld(name),name);
  }
  assert.ok(!isWorld('yavayago'));
  assert.equal(nextWorld('diaspora'),'mercado');
  assert.equal(wrapFrame(-1),35);
  assert.equal(wrapFrame(-36),0);
  assert.equal(wrapFrame(145),1);
  for(const t of [0,1.56,5.12,7.15])assert.equal(worldOpacity(t),0);
  for(const t of [2.2,3,4.5])assert.equal(worldOpacity(t),1);
});
test('the bundled takes have stereo media containers and fast-start indexing',()=>{
  const root='assets/districts/aurora/';
  for(const name of ['vinculo','cristal','latido','brisa','estrellas','eclipse','pluma','mundo']){
    const film=readFileSync(root+name+'.mp4');
    assert.equal(film.toString('ascii',4,8),'ftyp');
    assert(film.indexOf('moov')>0&&film.indexOf('moov')<film.indexOf('mdat'));
    assert(film.includes('avc1')&&film.includes('mp4a')&&film.includes('soun'));
  }
  for(const name of worlds){
    const data=readFileSync(root+name+'.webp');
    assert.equal(data.toString('ascii',8,16),'WEBPVP8X');
    assert(data[20]&16);
    assert.equal(data.readUIntLE(24,3)+1,1344);
    assert.equal(data.readUIntLE(27,3)+1,1344);
  }
});
test('reduced motion outranks manual quality and automatic reduction requires sustained slowness',()=>{
  assert(!slowFrames([17,41,18]));
  assert(!slowFrames([15]));
  assert(slowFrames([42,18,19]));
  assert.deepEqual(renderPolicy('auto',false,true),{direct:false,still:false,ambient:false});
  assert.deepEqual(renderPolicy('full',true,false),{direct:false,still:true,ambient:false});
  assert.deepEqual(renderPolicy('direct',false,false),{direct:true,still:true,ambient:false});
});
test('nearby towns are public centers in the same country, deduplicated and sorted',()=>{
  const origin:Place=['x.ni.1','Ciudad',110000,-860000];
  const east:Place=['x.ni.2','Este',110000,-859000];
  const north:Place=['x.ni.3','Norte',111500,-860000];
  const namesake:Place=['x.ni.4','Nórte',113000,-860000];
  const across:Place=['x.cr.9','Frontera',110300,-860000];
  const far:Place=['x.ni.5','Lejos',140000,-860000];
  assert.deepEqual(around([origin,far,north,east,across,namesake],origin).map(n=>n.p),[east,north]);
  assert.equal(townDistance(origin,origin),0);
  assert(Math.abs(townDistance(origin,east)-10.91)<.1);
  assert.deepEqual(around([],origin),[]);
});
test('a new town is not persisted without a distinct decision',()=>{
  assert.equal(locationUpdate('town',true,'other',false),'session');
  assert.equal(locationUpdate('town',true,'town',false),'session');
  assert.equal(locationUpdate('town',true,'town',true),'unchanged');
  assert.equal(locationUpdate(undefined,false,'town',true),'save');
});

import {galleryPath,validItem,localFirst,suggest} from './presenceLogic.ts';
import {gunzipSync} from 'node:zlib';
import {runInNewContext} from 'node:vm';

const rootPresence='modules/presencia/android/src/main/assets/presencia/';
test('Presencia remains available on demand after the opening film',()=>{
  assert.equal(voiceIntent('Roxi, abre Presencia'),'presencia');
  assert.equal(voiceIntent('No abras presencia'),null);
  assert.equal(stageMode('presencia',true,false).home,false);
});
test('Gallery verifies feed paths and ignores other district links',()=>{
  const item={id:'a123',title:'Teléfono',detail:'C$ 700',place:'León',path:'/mercadito/a123',at:'',featured:false,image:null};
  assert.ok(validItem(item,'mercado'));
  assert.ok(validItem({...item,path:'/work/posts/a123'},'trabajo'));
  assert.ok(!validItem({...item,path:'/mercadito/other'},'mercado'));
  assert.ok(!validItem({...item,path:'https://external.invalid/'},'mercado'));
  assert.ok(!validItem(null,'animales'));
  assert.equal(validItem({...item},'comunidad'),false);
  assert.ok(!validItem({...item,id:'..',path:'/mercadito/..'},'mercado'));
  const input=[{...item,id:'b',place:'Granada'},item];
  assert.equal(localFirst(input,'LEON')[0],item);
  assert.equal(input[0].id,'b');
  assert.equal(galleryPath('mercado','zapatos & ropa'),'/api/mobile/v1/feed/mercadito?page=1&q=zapatos%20%26%20ropa');
  assert.equal(galleryPath('salud',''),null);
});
test('Suggestions do not execute a search or reverse negative intent',()=>{
  assert.equal(suggest('Busco un electricista hoy'),'servicios');
  assert.equal(suggest('Quiero alquilar una casa'),'hogar');
  assert.equal(suggest('Busco MOTO'),'mercado');
  assert.equal(suggest('No quiero buscar trabajo'),null);
  assert.equal(suggest('Adoptar un perro'),'animales');
  assert.equal(suggest('Quiero un taxi'),'yavayago');
});
test('The offline scene includes a full pose, face streams, wings, audio and every miniature',()=>{
  const m=gunzipSync(readFileSync(rootPresence+'actor.bin'));
  const v=m.readUInt32LE(0),n=m.readUInt32LE(4);
  assert.ok(v>100000&&n>600000);
  assert.equal(m.length,8+v*48+n*4);
  for(let k=0;k<n;k++)if(m.readUInt32LE(8+v*48+4*k)>=v)assert.fail('Invalid triangle');
  for(let k=0;k<v;k++){
    const off=8+k*48+14;
    if(m[off]>=60||m[off+1]>=60||m[off+2]>=60||m[off+3]+m[off+4]>255)assert.fail('Invalid rig weights');
  }
  assert.equal(gunzipSync(readFileSync(rootPresence+'crest.bin')).length%36,0);
  assert.ok(readFileSync(rootPresence+'bienvenido.mp3').length>20000);
  for(const district of showcases){
    const file=readFileSync(rootPresence+'mundos/'+district.key+'.webp');
    assert.equal(file.toString('ascii',8,12),'WEBP');
  }
});
test('A moving live target reaches either fingertip without stretching the arm',()=>{
  const rig=runInNewContext(readFileSync(rootPresence+'rig.js','utf8')+'\nnew Rig(model)',{
    model:JSON.parse(readFileSync(rootPresence+'skeleton.json','utf8'))
  });
  assert.equal(rig.list.length,60);
  for(const side of ['L','R']){
    for(const [x,z] of [[.24,1.14],[.09,1.27],[.29,1.32],[.83,.3]]){
      const target=[side==='L'?x:-x,0,z];
      for(let k=0;k<32;k++)rig.pose(1+k/60,1/60,{target,reach:1,step:1,side,hold:0,attention:0,express:.5,talk:.35,purse:.15,point:1});
      assert.ok(rig.skin.every(Number.isFinite));
      if(x<.5)assert.ok(Math.hypot(rig.tip[0]-target[0],rig.tip[2]-z)<.001);
      for(const name of ['UpperArm','Forearm']){
        const joint=rig.j[name+'.'+side],next=rig.j[(name==='UpperArm'?'Forearm':'Hand')+'.'+side];
        const distance=Math.hypot(...next.h.map((v:number,i:number)=>v-joint.h[i]));
        assert.ok(Math.abs(distance-joint.len)<.0001);
      }
    }
  }
});

import {mapPosts} from './presenceLogic.ts';
test('Atlas pins use actual public posts, exclude ambiguous places and collapse repeated IDs',()=>{
  const a:Place[]=[['na.ni.mn.managua','Managua',121000,-860000],['na.ni.gr.santa','Santa Ana',117000,-862000],
    ['na.sv.sa.santa','Santa Ana',149000,-881000],['na.ni.le.leon','León',124000,-869000]];
  const item={id:'x',title:'Silla',detail:'C$ 100',place:'Managua',path:'/mercadito/x',at:'',featured:false,image:null};
  assert.deepEqual(mapPosts(a,[item,item,{...item,place:'Santa Ana'},{...item,place:'leon',id:'y',path:'/mercadito/y'},
    {...item,place:'león',id:'z',path:'/mercadito/z'},{...item,place:'Otro'}]),
    [{place:a[0],count:1},{place:a[3],count:2}]);
  assert.deepEqual(mapPosts(a,[]),[]);
});

import {adjacent,position,sweep,portalSize,feedUrl,appendPage,photoFor,toggleCompare,replaceCompared,describe} from './showroomLogic.ts';
const firstAd={id:'a',title:'A',detail:'C$ 100',place:'Granada',path:'/mercadito/a',at:'',featured:false,image:null};
const secondAd={...firstAd,id:'b',title:'B',path:'/mercadito/b'};
test('Vitrina follows the home rail and returns to the same selection in either direction',()=>{
  assert.equal(order.length,16);
  assert.deepEqual(order.slice(0,3).map(i=>showcases[i].key),['mercado','salud','yavayago']);
  order.forEach((id,i)=>{
    assert.ok(describe[showcases[id].key]);
    assert.equal(position(id),i);
    assert.equal(adjacent(id,1),order[(i+1)%order.length]);
    assert.equal(adjacent(adjacent(id,1),-1),id);
  });
  assert.equal(stageMode('vitrina',true,false).home,false);
});
test('Vertical scrolling and taps cannot switch districts',()=>{
  assert.equal(sweep(2,9),0);assert.equal(sweep(46,78),0);assert.equal(sweep(-42,5),1);assert.equal(sweep(39,1),-1);
  for(const [w,h] of [[320,508],[360,710],[390,870],[630,1120]]){
    assert.ok(portalSize(w,h)<=w-80);assert.ok(portalSize(w,h)<=h*.35);
  }
});
test('Only supported routes load, pages are bounded and product searches stay encoded',()=>{
  assert.equal(feedUrl('mercado','moto & bici',2),'/api/mobile/v1/feed/mercadito?page=2&q=moto%20%26%20bici');
  assert.equal(feedUrl('trabajo','moto',50),'/api/mobile/v1/feed/work?page=50');
  assert.equal(feedUrl('mercado','',51),null);
  assert.equal(feedUrl('mercado','',0),null);
  assert.equal(feedUrl('yavayago','',1),null);
  assert.doesNotThrow(()=>feedUrl('mercado','x'.repeat(79)+'🪶',1));
});
test('Rejects out-of-order pages and removes duplicates within a page and across pages',()=>{
  const reply={items:[firstAd,null,secondAd,secondAd,{...secondAd,path:'/work/posts/b'}],page:2,hasMore:true};
  const before=[firstAd];
  assert.equal(appendPage(before,reply,'mercado',1),null);
  assert.deepEqual(appendPage(before,reply,'mercado',2),{rows:[firstAd,secondAd],next:3,locked:false});
  assert.equal(before.length,1);
  assert.equal(appendPage([], {...reply,page:50},'mercado',50)?.next,null);
  assert.equal(appendPage([], {items:false},'mercado',1),null);
});
test('Signing out clears private results even when a response contains an old page',()=>{
  const previous={...firstAd,path:'/community/a'};
  assert.deepEqual(appendPage([previous],{items:[previous],signedOut:true,page:1},'comunidad',1),{rows:[],locked:true,next:null});
});
test('Comparing is limited to two actual Mercadito results and preserves the original price strings',()=>{
  const single=toggleCompare([],firstAd);
  const pair=toggleCompare(single,secondAd);
  assert.deepEqual(pair,[firstAd,secondAd]);
  assert.deepEqual(toggleCompare(pair,{...firstAd,id:'c',path:'/mercadito/c'}),pair);
  assert.deepEqual(toggleCompare(pair,firstAd),[secondAd]);
  assert.deepEqual(toggleCompare(single,{...secondAd,path:'/work/posts/b'}),single);
  assert.deepEqual(replaceCompared(pair,[{...firstAd,detail:'US$ 8'}]).map(item=>item.detail),['US$ 8','C$ 100']);
  assert.equal(firstAd.detail,'C$ 100');
});
test('Gallery media only uses an exact server media ID',()=>{
  const base='https://yavaya.lat';
  assert.equal(photoFor(base+'/media/a-7',base),base+'/media/a-7');
  for (const source of [null,22,'https://else.invalid/media/x',base+'/media/../me',base+'/media/xx?secret',base+'/media/%2E%2E'])assert.equal(photoFor(source,base),null);
});

import {filterListings,interpret,readWatch,listingPrice,watchKey,fresh,summary} from './alma.ts';
test('Alma understands a spoken Nicaraguan place and a strict dollar budget',()=>{
  const intent=interpret('Roxi, busco una moto en Managua por menos de 1,500 dólares.');
  assert.deepEqual(intent,{term:'moto',city:'managua',limit:1500,currency:'USD',strict:true});
  assert.equal(summary(intent!),'moto  ·  managua  ·  < USD 1500');
  assert.deepEqual(interpret('Motos en Managua por menos de mil quinientos dólares'),intent);
  assert.equal(voiceIntent('Roxi, abre Alma'),'presencia');
  assert.equal(voiceIntent('No abras Alma'),null);
});
test('Only whole and explicitly denominated prices qualify',()=>{
  for(const x of ['US$ 1,455','1.455 US$','1455 USD','USD 1 455'])assert.deepEqual(listingPrice(x),{currency:'USD',amount:1455});
  for(const x of ['C$1,455','1.455 NIO'])assert.deepEqual(listingPrice(x),{currency:'NIO',amount:1455});
  for(const x of ['MX$1,455','$1,455','€17','USD 3.15','C$ 1–5','US$ 0','US$ -5'])assert.equal(listingPrice(x),null);
  for(const query of ['moto hasta 1500','moto por menos de 1,50 dólares','no busco motos','moto hasta 50 dólares o córdobas'])assert.equal(interpret(query),null);
});
test('Alma keeps town, currency, strict and inclusive bounds independent',()=>{
  const card={id:'a',path:'/mercadito/a',title:'Moto',place:'Managua',detail:'US$ 1,499',at:'',image:null,featured:false};
  const rows=[card,{...card,detail:'1500 USD'},{...card,detail:'C$ 1,000'},{...card,place:'León'},{...card,path:'/bad'}];
  assert.deepEqual(filterListings(rows,interpret('moto en Managua por menos de US$1,500')!),[card]);
  assert.equal(filterListings(rows,interpret('moto en Managua hasta 1500 dólares')!).length,2);
  assert.equal(filterListings(rows,interpret('moto en Leon')!).length,1);
  assert.equal(filterListings(rows,interpret('moto hasta 1000 córdobas')!).length,1);
});
test('Alma watch is member scoped and rejects malformed records, old and future timestamps',()=>{
  assert.equal(watchKey('guest'),null);
  assert.equal(watchKey(''),null);
  assert.notEqual(watchKey('member.a'),watchKey('member.b'));
  for(const raw of ['wrong','null','{}','{"query":"x","since":0}'])assert.equal(readWatch(raw),null);
  const old={query:'moto',since:100};
  assert.deepEqual(readWatch(JSON.stringify(old)),old);
  const rows=[99,100,101,900].map(n=>({id:String(n),title:'c',place:null,detail:'',path:'',at:new Date(n).toISOString(),image:null,featured:false}));
  assert.deepEqual(fresh(rows,100,800),[rows[2]]);
});
test('Alma side steps keep both leg chains and the wrist finite at different frame rates',()=>{
  const rig=runInNewContext(readFileSync(rootPresence+'rig.js','utf8')+'\nnew Rig(model)',{
    model:JSON.parse(readFileSync(rootPresence+'skeleton.json','utf8'))
  });
  for(let i=0;i<100;i++){
    const aside=i<=50?i/50:2-i/50;
    rig.pose(i/40,i%4?1/60:.115,{target:[.2,0,1.1],reach:0,step:1,side:'R',hold:1,attention:1,express:.5,talk:0,purse:0,point:0,aside,wind:1,watch:.5,cue:i/40});
    assert.ok(rig.skin.every(Number.isFinite));
    for(const foot of ['R','L']){
      for(const [src,dst] of [['Thigh','Shin'],['Shin','Foot']]){
        const a=rig.j[src+'.'+foot],b=rig.j[dst+'.'+foot];
        assert.ok(Math.abs(Math.hypot(...b.h.map((v:number,k:number)=>v-a.h[k]))-a.len)<.0001);
      }
    }
  }
});

test('both 20-second poses carry the same local, interruptible Spanish recording',()=>{
  for(const name of ['consulta','consulta-libre']){
    const bytes=readFileSync('assets/districts/nocturna/'+name+'.mp4');
    assert.ok(bytes.indexOf('moov')>0 && bytes.indexOf('moov')<bytes.indexOf('mdat'));
    assert.equal(bytes.readUInt32BE(bytes.indexOf('stsz')+12),102);
    assert.ok(bytes.includes(Buffer.from('mp4a')));
  }
});

import {cinemaRequest,roomRequest,listingCard,invitation,weatherStation,observation,managuaCode,granadaCode,floorHit,lightAt} from './roomLogic.ts';

test('Only explicit model or city requests open the room',()=>{
  assert.deepEqual(roomRequest('Roxi, mostrame la moto en 3D, por favor.'),{kind:'moto'});
  assert.deepEqual(roomRequest('Roxi, mostrame Managua.'),{kind:'managua'});
  assert.deepEqual(roomRequest('Quiero ver casas en Managua'),{kind:'managua'});
  assert.equal(roomRequest('Busco un apartamento barato en Managua'),null);
  assert.deepEqual(roomRequest('Quiero ver casas en Granada'),{kind:'granada'});
  assert.deepEqual(roomRequest('¡Mostrame Granada en miniatura!'),{kind:'granada'});
  for(const phrase of ['no busco casas en Granada','quiero vender una moto','moto','busco una casa en Granada por menos de $100','abrí Atlas'])assert.equal(roomRequest(phrase),null);
  assert.deepEqual(stageMode('exhibit',true,false),{home:false,hidden:true});
});

test('Mirador keeps seller identity separate from the illustrative district films',()=>{
  const film={district:'yavayago',action:null,id:null};
  assert.deepEqual(cinemaRequest(film),{kind:'moto'});
  assert.deepEqual(cinemaRequest({...film,district:'hogar'}),{kind:'granada'});
  assert.equal(cinemaRequest({...film,id:'video'}),null);
  const id='b524b7ad-26dd-4572-a0b4-3e732d34d4bd';
  const action={kind:'want',page:'/mercadito/'+id,whatsapp:null,signIn:false,label:'Quiero'};
  assert.deepEqual(cinemaRequest({...film,id:'post',action}),{kind:'listing',id});
  for(const page of ['//bad/mercadito/'+id,action.page+'/extra',action.page+'?query=1','/mercadito/other'])assert.equal(cinemaRequest({...film,action:{...action,page}}),null);
  const data={id,price:'C$ 3,000',title:'Producto',photos:['https://yavaya.lat/media/photo']};
  const row=listingCard(data,id);
  assert.equal(row?.path,action.page);
  assert.equal(row?.image,data.photos[0]);
  assert.equal(listingCard({...data,id:'other'},id),null);
  assert.equal(listingCard({...data,title:null},id),null);
});

test('Returning home only offers an expressly opted-in search in a member profile',()=>{
  const save={query:'motos en Granada',since:8907};
  const opt={...save,home:true};
  assert.deepEqual(invitation('member.5',JSON.stringify(opt)),opt);
  for(const raw of [null,'}',JSON.stringify(save),JSON.stringify({...save,home:1}),JSON.stringify({...opt,query:'no quiero'})])
    assert.equal(invitation('member.5',raw),null);
  assert.equal(invitation('guest',JSON.stringify(opt)),null);
});

test('Rain uses a nearby Atlas station within the same country, or stays off',()=>{
  const all=JSON.parse(readFileSync('src/market/places.json','utf8')) as Place[];
  assert.equal(all.find(p=>p[0]===managuaCode)?.[1],'Managua');
  const town=all.find(p=>p[0]===granadaCode)!;
  assert.equal(town[1],'Granada');
  assert.equal(weatherStation(town)?.id,'MNMG');
  assert.equal(weatherStation(['ca.cr.x','other',town[2],town[3]]),null);
  assert.equal(weatherStation(['ca.ni.x','far',130000,-850000]),null);
  assert.equal(weatherStation(),null);
});

test('A stale, forecast, neighboring or missing METAR cannot start rain',()=>{
  const now=Date.UTC(2026,11,20,12,30);
  const header='2026/12/20 12:00\nMNMG 201200Z 05008KT 9999 ';
  for(const code of ['-RA','+SHRA','TSRA','DZ'])assert.equal(observation(header+code,'MNMG',now)?.rain,true);
  for(const code of ['VCSH','BKN030 TEMPO TSRA','RMK RA','NOSIG -RA','BECMG +RA'])
    assert.equal(observation(header+code,'MNMG',now)?.rain,false);
  assert.equal(observation(header+'NIL','MNMG',now),null);
  assert.equal(observation(header+'RA','MNBL',now),null);
  assert.equal(observation(header+'RA','MNMG',now+61*60000),null);
  assert.equal(observation(header+'RA','MNMG',now-40*60000),null);
});

test('Light follows local time and floor reflections stay underfoot',()=>{
  assert.notEqual(lightAt(new Date(2026,11,21,10)).tint,lightAt(new Date(2026,11,21,23)).tint);
  assert.equal(lightAt(new Date(2026,11,20)).holiday,true);
  assert.equal(lightAt(new Date(2026,11,27)).holiday,false);
  assert.equal(floorHit(40,300,320,550),null);
  assert.equal(floorHit(40,0,0,0),null);
  assert.equal(floorHit(-5,501,320,550),null);
  assert.ok(floorHit(130,490,320,550)!.span<floorHit(130,549,320,550)!.span);
});

test('The tracked handoff matches the take, two complete transparent 36-view turntables and local sound',()=>{
  const dir='assets/districts/umbral/';
  const samples=JSON.parse(readFileSync('src/market/lift.json','utf8')) as number[][];
  const take=readFileSync(dir+'entrega.mp4');
  assert.equal(take.readUInt32BE(take.indexOf('stsz')+12),157);
  assert.equal(samples.length,157);
  assert.ok(samples.every(([x,y])=>x>=0&&x<720&&y>=0&&y<1280));
  assert.ok(samples[30][0]<samples[60][0]);
  assert.ok(readFileSync(dir+'pulso.m4a').includes('mp4a'));
  for(const name of ['granada','moto']){
    const atlas=readFileSync(dir+name+'.webp');
    assert.equal(atlas.toString('ascii',8,16),'WEBPVP8X');
    assert.ok(atlas[20]&16);
    assert.equal(atlas.readUIntLE(24,3)+1,320*6);
    assert.equal(atlas.readUIntLE(27,3)+1,320*6);
  }
});

import {answer,validTap} from './echo.ts';
const point={x:67,y:120,t:300};
test('answers look to the second tap and alternate with a nod',()=>{
  const next={...point,t:432};
  assert.equal(answer(point,next,320,0),'hola');
  assert.equal(answer(point,next,320,1),'gracias');
  assert.equal(answer({...point,x:255},{...next,x:270},320,2),'buenas');
  assert.equal(answer({...point,x:255},{...next,x:270},320,3),'aqui');
});
test('drags, holds, distant contacts and late or duplicate events are not replies',()=>{
  assert(!validTap(point,{...point,x:94}));
  assert(!validTap(point,{...point,t:560}));
  assert(validTap(point,{...point,t:346,y:123}));
  for(const t of [201,325,761])assert.equal(answer(point,{...point,t},320,0),null);
  assert.equal(answer(point,{...point,t:405,y:212},320,0),null);
});

test('an observed local storm is distinct from forecast, remarks and distant thunder',()=>{
  const now=Date.UTC(2026,11,20,14,0);
  const raw='2026/12/20 14:00\nMNMG 201400Z 06008KT 5000 ';
  for(const code of ['TS','+TSRA','-TSRAGR'])assert(observation(raw+code,'MNMG',now)?.storm);
  for(const code of ['RA','VCTS','RMK TSRA','FEW022 TEMPO TSRA','SHRA'])assert(!observation(raw+code,'MNMG',now)?.storm);
  assert.equal(observation(raw+'TSRA','MNMG',now+91*60000),null);
  assert(slowFrames([31,36]));
  assert(!slowFrames([28,50]));
});
test('all reflections stay within a complete image cell on each texture',()=>{
  const atlas=JSON.parse(readFileSync('src/market/mirror.json','utf8'));
  for(const name of ['soles','escena','cine']){
    const {rows,clips}=atlas[name];
    const intervals=Object.values(clips) as [number,number][];
    let at=0;
    for(const [offset,count] of intervals){
      assert.equal(offset,at);
      assert(count>0);at+=count;
    }
    assert.equal(Math.ceil(at/16),rows);
    const image=readFileSync('assets/districts/eco/'+name+'.webp');
    assert.equal(image.toString('ascii',12,16),'VP8X');
    assert.equal(image.readUIntLE(24,3)+1,16*108);
    assert.equal(image.readUIntLE(27,3)+1,rows*38);
  }
  assert.equal(Object.keys(atlas.cine.clips).length,16);
});
test('each studio take has audio and fast start, with the four replies at equal length',()=>{
  for(const n of ['hola','aqui','buenas','gracias','bota','vaho','motor','nicaragua']){
    const b=readFileSync('assets/districts/eco/'+n+'.mp4');
    assert(b.includes('mp4a')&&b.includes('avc1')&&b.indexOf('moov')>0&&b.indexOf('moov')<b.indexOf('mdat'));
    assert.equal(b.readUInt32BE(b.indexOf('stsz')+12),n==='bota'?255:n==='vaho'?151:n==='motor'||n==='nicaragua'?132:84);
  }
});

import {companion,protectedPlayback,viewing} from './audience.ts';

test('a compact autoplay has the same protection as a chosen video, including buffering',()=>{
  for(const manual of [false,true]){
    for(const state of [viewing(true,false,false,false,manual),viewing(true,true,true,true,manual),
      viewing(true,true,true,false,manual)])assert(protectedPlayback(state,true,false));
  }
  const end=viewing(true,true,false,false,false);
  assert.equal(end,'stopped');
  assert(!protectedPlayback(end,true,false));
  assert(!protectedPlayback('off',true,false));
  assert(protectedPlayback(end,true,true));
  assert(!protectedPlayback('playing',false,false));
});
test('her gaze waits for actual playback at the wrist, resets on pause, and has a cooldown',()=>{
  const gaze=companion();
  gaze.observe(true,0);gaze.observe(false,2200);
  assert(!gaze.glance(3000));
  gaze.observe(true,3001);gaze.observe(true,4500);
  assert(!gaze.glance(5300));assert(gaze.glance(5301));
  gaze.observe(false,5500);gaze.observe(true,6200);
  assert(!gaze.glance(36300));assert(gaze.glance(36301));
});
test('six new scenes have timed reflections, audio and fast start. City film has its own soundtrack',()=>{
  const atlas=JSON.parse(readFileSync('src/market/mirror.json','utf8'));
  for(const [name,frames] of Object.entries({hombro:249,temporal:201,fuga:255,foto:215,noche:255,luz:159,capital:132})){
    const file=readFileSync('assets/districts/vida/'+name+'.mp4');
    assert(file.includes('avc1')&&file.includes('mp4a')&&file.indexOf('moov')>0&&file.indexOf('moov')<file.indexOf('mdat'));
    assert.equal(file.readUInt32BE(file.indexOf('stsz')+12),frames);
    if(name!=='capital')assert.equal(atlas.escena.clips[name][1],Math.round(frames*4/30));
  }
});


import {previousPrice,savedSearch} from './alma.ts';
test('reminder prices stay local to an opt-in and compare the same listing, currency and explicit amounts only',()=>{
  const item={...firstAd,detail:'C$ 2,500',path:'/mercadito/a'};
  const rows=[item,{...item,id:'b',path:'/mercadito/b',detail:'$5'}];
  const without=savedSearch('moto',100,false,rows);
  assert.deepEqual(without,{query:'moto',since:100});
  const withHome=savedSearch('moto',100,true,rows);
  const watch=readWatch(JSON.stringify(withHome));
  assert.deepEqual(watch?.prices,[['a','NIO',2500]]);
  assert.equal(previousPrice(watch,{...item,detail:'2,450 NIO'}),'C$ 2,500');
  for(const detail of ['US$ 100','C$ 3,000','C$ 2,500','$40','C$ 120.05','consultá'])assert.equal(previousPrice(watch,{...item,detail}),null);
  assert.equal(previousPrice(watch,{...item,id:'b',path:'/mercadito/b',detail:'C$ 150'}),null);
  assert.equal(previousPrice(without,{...item,detail:'C$ 1'}),null);
  assert(!readWatch(JSON.stringify({...withHome,home:false}))?.prices);
  assert(!readWatch(JSON.stringify({...withHome,prices:[[null,'NIO',3],['a','NIO',-1]]}))?.prices);
  const big=Array.from({length:20},(_,n)=>({...item,id:String(n),path:'/mercadito/'+n}));
  assert.equal(savedSearch('Silla',1,true,big).prices?.length,10);
});
test('the display case retains seller angles only from the app media route',()=>{
  const id='b524b7ad-26dd-4572-a0b4-3e732d34d4bd',origin='https://yavaya.lat';
  const card=listingCard({id,price:'C$ 34',title:'Artículo',photos:[null,'bad',origin+'/media/front',origin+'/media/back','https://other.example/media/item']},id);
  assert.deepEqual(card?.photos.map(photo=>photoFor(photo,origin)).filter(Boolean),[origin+'/media/front',origin+'/media/back']);
});
