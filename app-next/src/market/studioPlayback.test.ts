import {test} from 'node:test';
import assert from 'node:assert/strict';
import {showcases} from './showcase.ts';
import {studioShortcut,studioActions,subjectAt,wallCue} from './studioActions.ts';
import {productLoop,productSeek,studioEntry,studioLoop} from './studioPlayback.ts';
import {changeFilm,shouldPlay} from './playback.ts';
import {nextLeg,dragAngle} from './turntable.ts';

test('entering a studio projection keeps motion unless the viewer actually paused it',()=>{
  for (const {key} of showcases) {
    for(const at of [0,2,6,11]) {
      const cue=wallCue(key,{currentTime:at,duration:29});
      const moving=changeFilm(studioEntry(cue,true),'autoplay');
      assert.ok(shouldPlay(moving,true,false));
      assert.ok(!shouldPlay(moving,false,false));
      assert.ok(!shouldPlay(moving,true,true));
      assert.equal(changeFilm(studioEntry({...cue,paused:true},true),'autoplay'),'paused');
      assert.equal(studioEntry(cue,false),'poster');
    }
  }
});
test('Studio repeats the model films and preserves embedded replay and Directo',()=>{
  for(const {key} of showcases){
    assert.equal(studioLoop(true,key,true),!['santuario','aprender'].includes(key));
    assert.equal(studioLoop(false,key,true),false);
    assert.equal(studioLoop(true,key,false),false);
  }
});
test('both Mercadito subjects move without crossing into a different item during a selection',()=>{
  for(const subject of ['moto','zapatos'] as const){
    const loop=productLoop(subject,29)!;
    assert.ok(loop.until-loop.from>2);
    for(let t=loop.from;t<loop.until;t+=1/30){
      assert.equal(subjectAt('mercado',t,29),subject);
      assert.equal(productSeek(subject,t,29),null);
    }
    for(const dropped of [0,.04,.08,.15,.22]){
      assert.equal(subjectAt('mercado',loop.until+dropped,29),subject);
      assert.equal(productSeek(subject,loop.until+dropped,29),loop.from);
    }
    assert.equal(productSeek(subject,0,29),loop.from);
    for(const duration of [0,10,28,30,NaN])assert.equal(productSeek(subject,0,duration),null);
  }
  assert.equal(productSeek('moto',7.77,29),null);
  assert.equal(productSeek('mercado',17,29),null);
});
test('all wall actions reuse one of the exact displayed destinations and keep Aprender empty',()=>{
  for (const {key} of showcases) {
    const action=studioShortcut(key,subjectAt(key));
    if (key==='aprender') {assert.equal(action,null);continue;}
    assert.ok(action);
    assert.ok(studioActions(key,subjectAt(key)).some(other=>
      JSON.stringify(other.screen)===JSON.stringify(action.screen)));
  }
  assert.equal(studioShortcut('trabajo','district')?.label,'Mi hoja de vida');
  assert.equal(studioShortcut('hogar','district')?.label,'Cotizar mi techo');
  assert.equal(studioShortcut('violeta','district')?.icon,'calm');
  assert.equal(studioShortcut('mercado','moto')?.label,'Buscar una moto');
  assert.equal(studioShortcut('mercado','zapatos')?.label,'Buscar zapatos');
});
test('Trabajo resumes at a dragged angle, wraps in both directions and completes repeated orbits',()=>{
  assert.equal(dragAngle('orbit',9,150,300),27);
  assert.equal(dragAngle('orbit',34,50,300),4);
  assert.equal(dragAngle('orbit',2,-50,300),32);
  const first=nextLeg('orbit',27,1,5980);
  assert.equal(first.ms,1495);
  assert.equal(first.from,27);
  assert.equal(first.end,0);
  assert.equal(nextLeg('orbit',first.end,1,5980).ms,5980);
});
test('partial sheets resume in bounds at either end, without a jump to their initial pose',()=>{
  assert.equal(dragAngle('sweep',12,150,280),15);
  assert.equal(dragAngle('sweep',2,-150,280),0);
  assert.equal(dragAngle('sweep',14,75,300,true),2);
  for (let start=0;start<=15;start++) for (const dir of [-1,1]) {
    let frame=start, direction=dir;
    for(let i=0;i<10;i++){
      const next=nextLeg('sweep',frame,direction,2000);
      assert.equal(next.from,frame);
      assert.notEqual(next.from,next.to);
      assert.ok([0,15].includes(next.end) && next.ms>0);
      frame=next.end;direction=next.direction;
    }
  }
});
