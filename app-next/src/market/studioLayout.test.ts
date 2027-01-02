import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {aperture, canPreview, crop, glass, plate, projection, room, screenBottom, spill, studioAspect, wallAudio} from './studioLayout.ts';
import {focusDistrict, marketId, santuarioId, showcases, type Focus} from './showcase.ts';
import {followDistrict, horizontalDrag, order, railSteps, revealDistrict, slots, strip, wrapStart} from './rail.ts';

test('the measured glass is tied to the untrimmed studio master',()=>{
  const file=readFileSync('assets/districts/home/studio.webp');
  assert.equal(file.subarray(8,16).toString(),'WEBPVP8X');
  assert.equal(file.readUIntLE(24,3)+1,room.width);
  assert.equal(file.readUIntLE(27,3)+1,room.height);
  assert.equal(room.width/room.height,16/9);
  assert.ok(file.length<150000);
});

const fraction=(size:string)=>parseFloat(size)/100;
test('glass stays inside the fine gold rim after phone-pixel rounding',()=>{
  for(const pixels of [320,360,384,412,432,640,720,1080,1440,1536,2160]){
    const scale=pixels/room.width;
    const height=Math.round(room.height*scale);
    const left=fraction(aperture.left)*pixels,top=fraction(aperture.top)*height;
    const right=left+fraction(aperture.width)*pixels,bottom=top+fraction(aperture.height)*height;
    assert.ok(Math.round(left)>=436*scale && Math.round(right)<=1113*scale);
    assert.ok(Math.round(top)>=145*scale && Math.round(bottom)<=509*scale);
    assert.ok(Math.abs((left+right)/2-774.5*scale)<.51);
    assert.ok(Math.abs((top+bottom)/2-326.5*scale)<.51);
  }
});

test('portrait, square and landscape films fit without a crop or a stretched frame',()=>{
  const w=glass.right-glass.left,h=glass.bottom-glass.top;
  assert.equal(showcases[santuarioId]!.aspect,9/16);
  for(const aspect of [...showcases.map(s=>s.aspect),16/9,21/9]){
    const frame=projection(aspect);
    const x=w*fraction(frame.width),y=h*fraction(frame.height);
    assert.ok(x<=w && y<=h);
    assert.ok(x===w || y===h);
    assert.ok(Math.abs(x/y-aspect)<1e-6);
  }
});

test('silent home previews only open local media on a visible motion-enabled stage',()=>{
  for(const source of [1,'file:///local.mp4']){
    assert.ok(canPreview(source,true,false));
    assert.ok(!canPreview(source,true,true));
    assert.ok(!canPreview(source,false,false));
  }
  for(const path of ['/app/films/other.mp4','https://example.org/a.mp4'])assert.ok(!canPreview(path,true,false));
});

test('the centre district follows a settled swipe in both directions and across either seam',()=>{
  assert.equal(strip[slots+1],marketId);
  for(let start=0;start<=strip.length-slots;start++){
    const selected=strip[start+1]!;
    assert.equal(followDistrict(start,selected),null);
    for(const step of [-3,-2,-1,1,2,3]){
      const change=followDistrict(start+step,selected);
      assert.equal(change?.id,strip[wrapStart(start+step)+1]);
      assert.equal(change?.origin,.5);
    }
    assert.deepEqual(strip.slice(start,start+slots),strip.slice(wrapStart(start),wrapStart(start)+slots));
  }
});

test('the measured Android swipe centres YavayaGo and the reverse returns to Mercadito',()=>{
  const item=720/1.75/slots;
  const dx=(252-468)/1.75;
  const start=revealDistrict(slots,marketId);
  const next=start+railSteps(dx,0,item);
  const after=followDistrict(next,marketId)!;
  assert.equal(showcases[after.id]!.key,'yavayago');
  assert.equal(followDistrict(next+railSteps(-dx,0,item),after.id)!.id,marketId);
});

test('taps, short returns and vertical gestures stay put and long swipes never reveal a blank cell',()=>{
  assert.equal(horizontalDrag(4,0),false);
  assert.equal(horizontalDrag(31,10),true);
  for(const width of [320,360,412,720,1080]){
    const item=width/slots;
    for(const sign of [-1,1]){
      assert.equal(railSteps(sign*18,0,item),0);
      assert.equal(railSteps(sign*100,105,item),0);
      assert.equal(railSteps(sign*42,2,item),-sign);
      assert.equal(railSteps(sign*item,0,item),-sign);
      for(const id of order){
        const start=revealDistrict(slots,id);
        const next=start+railSteps(sign*width,1,item);
        assert.equal(next-start,-2*sign);
        assert.deepEqual(strip.slice(next,next+slots),strip.slice(wrapStart(next),wrapStart(next)+slots));
      }
    }
  }
});

test('in the closer composition the whole seating group, desk and film remain aligned',()=>{
  assert.ok(crop.left <= 91 && crop.left+crop.width >= 1480);
  assert.ok((room.width/crop.width)**2>=1.2);
  for(const pixels of [320,360,384,412,432,640,720,1080,1440,1536,2160]) {
    const scale=pixels/crop.width;
    const w=pixels*fraction(plate.width), h=pixels/studioAspect;
    const x=pixels*fraction(plate.left)+w*fraction(aperture.left), y=h*fraction(aperture.top);
    assert.ok(Math.round(x)>=(436-crop.left)*scale);
    assert.ok(Math.round(x+w*fraction(aperture.width))<=(1113-crop.left)*scale);
    assert.ok(Math.round(y)>=145*scale);
    assert.ok(Math.round(y+h*fraction(aperture.height))<=509*scale);
    assert.ok(Math.abs(y+h*fraction(aperture.height)-pixels*screenBottom)<1e-6);
  }
  for (const aspect of [9/16,1,16/9,21/9]) {
    const stops=Array.from(spill(aspect,'#FFAB58').matchAll(/([0-9.]+)%/g),m=>Number(m[1]));
    assert.equal(stops.length,6);
    assert.deepEqual(stops,[...stops].sort((a,b)=>a-b));
  }
});

test('the wall speaker requires explicit opt-in, a visible film and an uncontested audio channel',()=>{
  for (let n=0;n<32;n++) {
    const [visible,sound,speaking,requested,paused]=[1,2,4,8,16].map(bit=>Boolean(n&bit));
    assert.equal(wallAudio(visible,sound,speaking,requested,paused),n===11);
  }
});

test('either studio control opens the selected cinema directly and Back restores the same district',()=>{
  for(const id of order) {
    const home:Focus={id,phase:'hand'};
    const cinema=focusDistrict(home,{type:'cinema',id});
    assert.deepEqual(cinema,{id,phase:'film'});
    assert.deepEqual(focusDistrict(cinema,{type:'cancel'}),home);
    assert.equal(focusDistrict(home,{type:'cinema',id:-1}),home);
    const other=(id+1)%order.length;
    assert.equal(focusDistrict(home,{type:'cinema',id:other}),home);
  }
});

test('all studio and district gradient stops use Android-compatible offsets',()=>{
  for(const name of ['market/StudioLight','market/StudioPortal','hub/Interior']){
    const svg=readFileSync('src/'+name+'.tsx','utf8');
    const gradients=svg.match(/<(?:Linear|Radial)Gradient[\s\S]*?<\/(?:Linear|Radial)Gradient>/g);
    assert.ok(gradients?.length);
    for(const gradient of gradients!) {
      const stops=Array.from(gradient.matchAll(/offset="([^"]+)"/g),match=>match[1]!);
      assert.equal(stops[0],'0');
      assert.equal(stops.at(-1),'1');
      for(const offset of stops) assert.match(offset,/^(?:0(?:\.\d+)?|1)$/);
      assert.deepEqual(stops,stops.slice().sort());
    }
  }
});
