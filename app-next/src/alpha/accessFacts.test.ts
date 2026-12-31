import assert from 'node:assert/strict';
import test from 'node:test';
import { alphaResult, needsAlphaAccess } from './accessFacts.ts';

test('Alpha gate is restricted to configured Alpha builds, never ordinary preview/production', () => {
  assert.equal(needsAlphaAccess('alpha-access', false), true);
  assert.equal(needsAlphaAccess(null, true), true);
  assert.equal(needsAlphaAccess('production', false), false);
  assert.equal(needsAlphaAccess('mercadito-preview', false), false);
  assert.equal(needsAlphaAccess(null, false), false);
});
test('only the exact affirmative server response allows entry', () => {
  assert.equal(alphaResult(200, { allowed: true }), 'allowed');
  for (const [status, body] of [[0,null], [200,null], [200, {allowed: false}], [200,{allowed:'true'}],
    [500,{allowed:true}], [204,null], [404, {allowed:true}]] as const) {
    assert.equal(alphaResult(status, body), 'offline');
  }
});
test('revocation and invalid sessions cannot enter, even with misleading response bodies', () => {
  assert.equal(alphaResult(403, {allowed: true}), 'denied');
  assert.equal(alphaResult(401, {allowed: true}), 'sign_in');
});
