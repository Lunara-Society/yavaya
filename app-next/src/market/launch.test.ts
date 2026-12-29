import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audienceFresh, launchKey, ownerFor, readAudience, recentlyOpened} from './launch.ts';
import {entrance} from './continuity.ts';
import {glassBox, perchSize, reelFooter} from './glass.ts';
import {courierOpacity, handoffMs, outgoingVolume} from './playback.ts';

test('the intro becomes eligible exactly 12 hours after playback, even across midnight', () => {
  const start = Date.parse('2026-12-26T23:58:00-06:00');
  const last = String(start);
  for (const elapsed of [0, 120000, 43_199_999]) {
    assert.ok(recentlyOpened(last, start + elapsed, false));
    assert.equal(recentlyOpened(last, start + elapsed, true), false);
  }
  for (const elapsed of [43_200_000, 43_200_001, 86_400_000]) {
    assert.equal(recentlyOpened(last, start + elapsed, false), false);
  }
  for (const bad of [null, '', '0', '2026-12-26', 'oops', String(start + 1)]) {
    assert.equal(recentlyOpened(bad, start, false), false);
  }
});

test('repeated launches always play for the owner and skipped starts do not extend the member window', () => {
  const start = Date.parse('2026-12-29T06:30:00-06:00');
  const launches = [0, 20_000, 43_199_999, 43_200_000, 43_200_001, 86_400_000];
  for (const owner of [true, false]) {
    let last: string | null = null;
    const shown = launches.filter(elapsed => {
      const now = start + elapsed;
      if (entrance(false, false, 'auto', recentlyOpened(last, now, owner)) !== 'opening') return false;
      last = String(now);
      return true;
    });
    assert.deepEqual(shown, owner ? launches : [0, 43_200_000, 86_400_000]);
  }
  assert.ok(audienceFresh(start, start + 43_200_000));
  assert.equal(audienceFresh(start, start + 86_400_000), false);
  assert.equal(audienceFresh(0, start), false);
});

test('only the signed-in primary account gets the exception, respecting accessibility', () => {
  const owner = {yayId:'A', roxi:{unlimited:true}};
  assert.equal(ownerFor(owner, 'A'), true);
  assert.equal(ownerFor(owner, 'B'), null);
  assert.equal(ownerFor({yayId:'A', roxi:{plan:'max',unlimited:false}}, 'A'), false);
  assert.equal(ownerFor({yayId:'A', roxi:{unlimited:'true'}}, 'A'), null);
  assert.equal(ownerFor(null, 'A'), null);
  assert.equal(entrance(false,false,'auto',false), 'opening');
  assert.equal(entrance(true,false,'auto',false), 'open');
  assert.equal(entrance(false,true,'auto',false), 'open');
  assert.equal(entrance(false,false,'direct',false), 'open');
});

test('a fresh session never inherits another account’s playback exception', () => {
  const a = {tag:'one', id:'Y1', owner:true, checked:123};
  const raw = JSON.stringify(a);
  assert.deepEqual(readAudience(raw, 'one'), a);
  for (const other of [null, 'two', '']) assert.equal(readAudience(raw, other), null);
  for (const bad of ['{', '{}', null, JSON.stringify({...a,owner:'1'})]) assert.equal(readAudience(bad,'one'), null);
  assert.equal(new Set([undefined,'guest','Y1','Y2','Y-1','Y/1'].map(launchKey)).size, 6);
  assert.match(launchKey('Y / 12'), /^[a-zA-Z0-9._-]+$/);
});

test('compact video, identity, action and Guardian stay inside the measured stage', () => {
  for (const width of [280,320,360,384,412,480,640]) for (const height of [115,165,185,241,242,320,405,480,645]) {
    for (const aspect of [9/16,1,16/9]) for (const link of [true,false]) {
      const stage = {width, height, y:104};
      const footer = reelFooter(height,link);
      const box = glassBox(stage,aspect,link,footer.height);
      assert.ok(box.height > 0 && box.top >= stage.y);
      assert.ok(box.top + box.height + footer.height <= stage.y + height);
      assert.ok(box.left + box.width < box.body.left + box.body.plate * .19);
      assert.ok(box.top - perchSize(width,box.top,stage.y) * 1.828 >= stage.y);
      if (link && height >= 242) assert.ok(footer.height >= 44 + 42 + 48);
    }
  }
  assert.ok(glassBox({width:360,height:440,y:104},16/9,false).width > 160);
});

test('the courier frames the film and the old audio fades out monotonically', () => {
  assert.equal(courierOpacity(0,18),1);
  assert.equal(courierOpacity(9,18),0);
  assert.equal(courierOpacity(17,18),1);
  assert.equal(outgoingVolume(0),1);
  for(let t=1;t<=handoffMs;t++) assert.ok(outgoingVolume(t)<=outgoingVolume(t-1));
  assert.equal(outgoingVolume(handoffMs),0);
  assert.equal(outgoingVolume(handoffMs+10),0);
});
