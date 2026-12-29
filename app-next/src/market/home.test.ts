import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { showcases, marketId } from './showcase.ts';
import { arrivalTimes, headerPath, homeFormat, clipMark, districtScreen, quickActions, quickScreen, reelKey, sculpture } from './home.ts';
import { readMarks } from './bookmarks.ts';
import { readReel } from './glass.ts';

test('all 16 district sculptures have a unique cell and a one-tap native destination',()=>{
  const cells=new Set<string>();
  for(const [id,district] of showcases.entries()){
    const cell=sculpture(id);
    assert.ok(cell);
    assert.ok(cell.col < cell.columns && cell.row < cell.rows);
    cells.add(JSON.stringify(cell));
    assert.deepEqual(districtScreen(id),id===marketId ? {kind:'shop',query:''} : {kind:'hub',district:district.key});
  }
  assert.equal(cells.size,16);
  assert.equal(sculpture(-1),null);
  assert.equal(districtScreen(-1),null);
  for(const stem of ['hall','first','towns']) {
    const file=readFileSync('assets/districts/home/'+stem+'.webp');
    assert.equal(file.subarray(8,12).toString(),'WEBP');
    assert.ok(file.length<150000);
  }
});

test('Directo keeps six destinations and opens the empty Aprender district directly',()=>{
  assert.equal(new Set(quickActions.map(([key])=>JSON.stringify(quickScreen(key)))).size,6);
  for (const [key] of quickActions) assert.ok(quickScreen(key));
  assert.deepEqual(quickScreen('aprender'),{kind:'hub',district:'aprender'});
  assert.ok(!quickActions.some(([,label])=>/inglés/i.test(label)));
});

test('shallow screens and large fonts scroll, with a deliberate override for Directo',()=>{
  for(const width of [320,360,412,640]){
    assert.equal(homeFormat(width,720,1,false).list,false);
    assert.equal(homeFormat(width,720,1,true).list,true);
    assert.equal(homeFormat(width,490,1,false).list,true);
    assert.equal(homeFormat(width,720,1.8,false).list,true);
    assert.equal(homeFormat(width,720,1.4,false).columns,2);
  }
});

test('opening motion ends at the header on each screen width',()=>{
  assert.deepEqual(arrivalTimes,[0,80,240,360]);
  for(const width of [320,360,412,640]){
    const {x,y}=headerPath(width*.76,328,width,33);
    assert.equal(x[0],width*.76);
    assert.equal(x[3],width/2);
    assert.equal(y[3],88);
    assert.ok(y[0]===y[1] && y[1]>y[2] && y[2]>y[3]);
  }
});

test('a reel can only save a real listing, never an ad ID, creator, outside URL or contact',()=>{
  const uuid='0f8fad5b-d9cb-469f-a165-70867728950e';
  const [clip]=readReel({ok:true,district:null,items:[{id:'example',kind:'video',ai:false,
    media:{high:'/mirador/media/example/movie.mp4'},caption:'Pan',page:'/members/a',
    action:{page:'/mercadito/'+uuid,kind:'want',label:'Ver publicación'}}]},null,false);
  assert.deepEqual(clipMark(clip),{kind:'listing',value:uuid,title:'Pan'});
  assert.equal(clipMark({...clip,action:null}),null);
  assert.equal(clipMark({...clip,id:null}),null);
  assert.equal(clipMark({...clip,page:'/mercadito/publish',action:null}),null);
  assert.equal(clipMark({...clip,page:'https://example.org/mercadito/'+uuid,action:null}),null);
  const pin=clipMark({...clip,page:'/mirador/v/example',action:null});
  assert.deepEqual(pin,{kind:'video',value:'example',title:'Pan'});
  assert.deepEqual(readMarks(JSON.stringify([pin,{...pin,value:'../bad'}])),[pin]);
  assert.equal(clipMark({...clip,page:'/mirador/v/other',action:null}),null);
});

test('changing profile, town or district invalidates the preview and playhead',()=>{
  const key=reelKey('A',0,false,'010');
  assert.notEqual(key,reelKey('B',0,false,'010'));
  assert.notEqual(key,reelKey('A',1,false,'010'));
  assert.notEqual(key,reelKey('A',0,false,'020'));
  assert.notEqual(key,reelKey('A',0,true,'010'));
});
