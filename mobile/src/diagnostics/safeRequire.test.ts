import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSafely } from './safeRequire.ts';
import { needsEmitWarning, silentEmitWarning } from '../core/shims.ts';

type Handler = (error: unknown, isFatal?: boolean) => void;

function fakeErrorUtils() {
  const calls: unknown[] = [];
  let handler: Handler = (error) => {
    calls.push(error);
  };
  const original = handler;
  return {
    calls,
    original,
    utils: {
      getGlobalHandler: () => handler,
      setGlobalHandler: (h: Handler) => {
        handler = h;
      },
      reportFatalError: (e: unknown) => handler(e, true),
    },
  };
}

test('a fault Metro reports as fatal while a module loads is thrown to the caller instead', () => {
  const f = fakeErrorUtils();
  const boom = new TypeError('undefined is not a function');
  // Metro's guardedLoadModule: report the error as fatal, then return undefined.
  assert.throws(() => loadSafely(() => {
    f.utils.reportFatalError(boom);
    return undefined;
  }, f.utils), boom);
  assert.equal(f.calls.length, 0, 'the app-closing handler never ran');
  assert.equal(f.utils.getGlobalHandler(), f.original, 'the handler is put back');
});

test('a module that loads cleanly is returned and the handler is put back', () => {
  const f = fakeErrorUtils();
  assert.deepEqual(loadSafely(() => ({ NexusWorld: 'view' }), f.utils), { NexusWorld: 'view' });
  assert.equal(f.utils.getGlobalHandler(), f.original);
});

test('an error thrown directly is passed on and the handler is put back', () => {
  const f = fakeErrorUtils();
  assert.throws(() => loadSafely(() => {
    throw new Error('direct');
  }, f.utils), { message: 'direct' });
  assert.equal(f.utils.getGlobalHandler(), f.original);
});

test('without ErrorUtils the module simply loads', () => {
  const loaded = 'module';
  assert.equal(loadSafely(() => loaded, undefined), loaded);
});

test('React Native, whose process cannot emit warnings, gets a silent one; Node keeps its own', () => {
  assert.equal(needsEmitWarning({}), true);
  assert.equal(needsEmitWarning({ emitWarning: () => undefined }), false);
  assert.equal(needsEmitWarning(undefined), false);
  assert.doesNotThrow(() => silentEmitWarning());
});
