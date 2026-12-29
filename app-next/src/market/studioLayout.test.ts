import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {aperture, canPreview, glass, projection, room} from './studioLayout.ts';
import {focusDistrict, marketId, santuarioId, showcases, type Focus} from './showcase.ts';
import {followDistrict, order, slots, strip, wrapStart} from './rail.ts';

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

test('the highlighted slot follows a settled swipe across all districts in either direction',()=>{
  assert.equal(strip[slots],marketId);
  for(let start=slots;start<slots+order.length;start++){
    for(let col=0;col<slots;col++){
      const selected=strip[start+col]!;
      assert.equal(followDistrict(start,start,selected),null);
      for(const step of [-3,-2,-1,1,2,3]){
        const change=followDistrict(start,start+step,selected);
        assert.equal(change?.id,strip[wrapStart(start+step)+col]);
        assert.equal(change?.origin,(col+.5)/slots);
      }
    }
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
