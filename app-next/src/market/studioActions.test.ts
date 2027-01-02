import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ROOMS} from '../hub/rooms.ts';
import {showcases} from './showcase.ts';
import {studioActions,subjectAt,wallCue} from './studioActions.ts';
import {readReel} from './glass.ts';
import {previewListing,reelPosition,refreshMs,retryMs,searchNews,untilRefresh} from './miradorFacts.ts';

test('exhibits use existing destinations, respect build exclusions and leave Aprender empty',()=>{
  const registry=readFileSync('src/hub/registry.ts','utf8');
  assert.equal(showcases.length,16);
  for (const {key} of showcases) {
    const actions=studioActions(key,subjectAt(key));
    assert.equal(actions.length===0,key==='aprender',key);
    assert.equal(actions.length,new Set(actions.map(a=>a.label)).size);
    for (const {screen} of actions) {
      if (screen.kind==='tool') {
        assert.ok(ROOMS[screen.district]?.tools.includes(screen.tool) || screen.tool==='ask');
        assert.ok(registry.includes('  '+screen.tool+': {'));
      } else assert.ok(['shop','sell','hub'].includes(screen.kind));
    }
  }
  assert.deepEqual(studioActions('constructor','district'),[]);
  assert.deepEqual(studioActions('aprender','moto'),[]);
});

test('real edit points switch from bag to shoes to motorbike and back, including scrubs',()=>{
  for (const t of [0,3.83,7.1,7.55,24.98,28,29,NaN]) assert.equal(subjectAt('mercado',t,29),'mercado');
  for (const t of [3.98,4.3,5.5,6.9]) assert.equal(subjectAt('mercado',t,29),'zapatos');
  for (const t of [7.8,8.05,8.7,9.14,10,14,23.5,24.85,13]) assert.equal(subjectAt('mercado',t,29),'moto');
  for (const duration of [0,NaN,20,89]) assert.equal(subjectAt('mercado',14,duration),'mercado');
  assert.equal(subjectAt('salud',12,29),'district');
  assert.equal(subjectAt('movilidad'),'moto');
});
test('the tap follows the visible wireframe through both cuts even between lighting events',()=>{
  for (let frame=0;frame<870;frame++) {
    const currentTime=frame/30;
    const snap=wallCue('mercado',{currentTime,duration:29});
    const expected=frame>=234 && frame<=748 ? 'moto' : frame>=118 && frame<213 ? 'zapatos' : 'mercado';
    assert.equal(snap.subject,expected,'frame '+frame);
    assert.equal(snap.seconds,currentTime);
  }
  assert.deepEqual(wallCue('mercado',null),{seconds:0,subject:'mercado'});
  assert.equal(wallCue('mercado',{currentTime:8.1,duration:41}).subject,'mercado');
  assert.equal(wallCue('mercado',{currentTime:NaN,duration:29}).seconds,0);
});
test('the local art for both paused selections is bundled at the original square resolution',()=>{
  const cinema=readFileSync('src/market/Mercadito.tsx','utf8');
  for(const file of ['moto','calzado']){
    const path='assets/districts/home/'+file+'.webp';
    const data=readFileSync(path);
    assert.ok(cinema.includes(path));
    assert.equal(data.toString('ascii',8,16),'WEBPVP8 ');
    assert.equal(data.readUInt16LE(26)&0x3fff,720);
    assert.equal(data.readUInt16LE(28)&0x3fff,720);
    assert.ok(data.length<=100*1024);
  }
});
test('both motorcycles open the same options, without acting on the member’s behalf',()=>{
  const motorcycle=studioActions('mercado','moto');
  assert.deepEqual(motorcycle,studioActions('movilidad','moto'));
  assert.deepEqual(motorcycle[0]?.screen,{kind:'shop',query:'moto'});
  assert.deepEqual(motorcycle[1]?.screen,{kind:'shop',query:'repuestos para moto'});
  assert.equal(motorcycle.at(-1)?.screen.kind,'sell');
  assert.equal(studioActions('mercado','zapatos')[0]?.screen.kind,'shop');
  assert.ok(motorcycle.every(x=>x.screen.kind!=='listing'));
});
const id='0f8fad5b-d9cb-469f-a165-70867728950e';
const entry={kind:'video',id:'reel22',ai:false,media:{high:'/mirador/media/reel22/video.mp4'},
  caption:'Pan dulce',action:{kind:'want',page:'/mercadito/'+id,label:'Ver anuncio'}};
const parsed=readReel({ok:true,district:null,items:[entry]},null,false)[0]!;
test('Mirador only links to an explicit, accessible marketplace listing',()=>{
  assert.equal(previewListing(parsed),id);
  assert.equal(previewListing({...parsed,id:null}),null);
  assert.equal(previewListing({...parsed,action:null}),null);
  assert.equal(previewListing({...parsed,action:{...parsed.action!,signIn:true}}),null);
  for (const page of ['/members/abc','//other.example','/mercadito/not-an-id','/mercadito/mine'])
    assert.equal(previewListing({...parsed,action:{...parsed.action!,page}}),null);
});
test('refresh preserves the active clip, backs off after a failure and handles clock changes',()=>{
  assert.equal(untilRefresh(0,100,false),0);
  assert.equal(untilRefresh(200,205,false),refreshMs-5);
  assert.equal(untilRefresh(200,206,true),retryMs-6);
  assert.equal(untilRefresh(200,180,true),0);
  const other={...parsed,id:'two'};
  assert.equal(reelPosition([other,parsed],parsed),1);
  assert.equal(reelPosition([other,parsed],undefined),0);
  assert.equal(reelPosition([other],parsed),0);
});
test('only actual new saved-search results surface, without item or search details',()=>{
  for (const row of [null,{}, {fresh:20}, {id:'a',fresh:0},{id:'a',fresh:-1},{id:'a',fresh:'8'}])
    assert.equal(searchNews({items:[row]}),false);
  assert.equal(searchNews({items:[{id:'a',fresh:1}]}),true);
});
