import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const reactReplay = require('../../scripts/react-replay-loader.cjs') as (source: string) => string;
const REACT = readFileSync('node_modules/next/dist/compiled/react-dom/cjs/react-dom-client.production.js', 'utf8');
const CORRECTED = 'resetHooksOnUnwind(next);\n      var fiber = next;\n      fiber === hydrationParentFiber &&';

/** A page that arrives in pieces is not thrown away and drawn twice (scripts/react-replay-loader.cjs). */
describe('React wakes a page up again in the right place', () => {
  it('the React this version of Next carries comes out corrected, once', () => {
    const out = reactReplay(REACT);
    expect(out.split(CORRECTED)).toHaveLength(2);
    expect(reactReplay(out)).toBe(out);
  });

  it('adds only the correction', () => {
    expect(reactReplay(REACT).replace(/ {6}var fiber = next;\n {6}fiber === hydrationParentFiber &&[\s\S]*?\(isHydrating = !0\)\)\);\n/, '')).toBe(REACT);
  });

  it('stops the build when the place is gone, instead of leaving it out in silence', () => {
    expect(() => reactReplay('function something() {}')).toThrow(/react-replay-loader/);
  });

  it('is in the build', () => {
    expect(readFileSync('next.config.ts', 'utf8')).toContain('scripts/react-replay-loader.cjs');
  });
});
