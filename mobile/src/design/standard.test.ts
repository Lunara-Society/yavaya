/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures */
/**
 * The owner's design standard, section 8 (docs/aether/DESIGN_STANDARD.md,
 * AX-D074): the absolute bans, checked so they cannot come back by accident.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { SHADERS } from '../render/shaders.ts';
import { buildDiorama } from '../nexus/world/dioramas.ts';
import { CIVILIZATIONS } from '../civilizations/registry.ts';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Words that name a banned effect, as code would name it, whole words only.
 * Matches "float motes = 1.0" and "spark"; rejects "member" and "industry".
 * https://regex101.com/?regex=%5Cb%28motes%3F%7Csparks%3F%7Csparkles%3F%7Cdust%7Ctwinkles%3F%7Cparticles%3F%7Cfireworks%3F%7Cconfetti%7Cglitter%7Cembers%3F%7Cfireflies%7Csnow%29%5Cb&flags=i&testString=float%20motes%20%3D%201.0%20%20member%20%20industry%20%20spark
 */
const BANNED = /\b(motes?|sparks?|sparkles?|dust|twinkles?|particles?|fireworks?|confetti|glitter|embers?|fireflies|snow)\b/i;
/**
 * A block comment. Matches "/* the dust is gone *\/"; rejects "float a = 1.0;".
 * https://regex101.com/?regex=%5C%2F%5C%2A%5B%5Cs%5CS%5D%2A%3F%5C%2A%5C%2F&flags=g&testString=%2F%2A%20the%20dust%20is%20gone%20%2A%2F%20float%20a%20%3D%201.0%3B
 */
const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g;
/**
 * A line comment to its end. Matches "// no sparks here"; rejects "float b = a / 2.0;".
 * https://regex101.com/?regex=%5C%2F%5C%2F%5B%5E%5Cn%5D%2A&flags=g&testString=float%20b%20%3D%20a%20%2F%202.0%3B%20%2F%2F%20no%20sparks%20here
 */
const LINE_COMMENT = /\/\/[^\n]*/g;
/**
 * Every uniform declaration, several may share a line. Matches "uniform float dust;" in
 * "uniform float2 size; uniform float dust;"; rejects "float m = dust;".
 * https://regex101.com/?regex=%5Cbuniform%20%5B%5E%3B%5D%2B%3B&flags=g&testString=uniform%20float2%20size%3B%20uniform%20float%20dust%3B%20float%20m%20%3D%20dust%3B
 */
const UNIFORM_DECL = /\buniform [^;]+;/g;
/**
 * A box shadow with no offset, which only glows. Matches "boxShadow: '0 0 10px gold'";
 * rejects "boxShadow: '0 8px 18px black'".
 * https://regex101.com/?regex=boxShadow%3A%5Cs%2A%5B%60%27%5C%22%5D0%200%20&flags=&testString=boxShadow%3A%20%270%200%2010px%20gold%27%20%20boxShadow%3A%20%270%208px%2018px%20black%27
 */
const GLOW_SHADOW = /boxShadow:\s*[`'"]0 0 /;

/** Shader code without its comments and without the uniform declarations kept only so callers need not change. */
const codeOf = (src: string): string => src.replace(BLOCK_COMMENT, '').replace(LINE_COMMENT, '').replace(UNIFORM_DECL, '');

test('no shader draws particles, motes, dust, sparks or twinkles', () => {
  Object.entries(SHADERS).forEach(([name, src]) => {
    const hit = codeOf(src).match(BANNED);
    assert.equal(hit, null, `${name} uses "${hit?.[0]}"`);
  });
});

test('no world miniature holds point particles or sprites, in or out of December', () => {
  [true, false].forEach((december) => CIVILIZATIONS.forEach((c) => {
    buildDiorama(c.id, { december }).group.traverse((o) => {
      assert.ok(!(o instanceof THREE.Points) && !(o instanceof THREE.Sprite), `${c.id} has ${o.type}`);
    });
  }));
});

test("the room's particle module stays gone", () => {
  assert.equal(existsSync(join(SRC, 'nexus/world/atmosphere.ts')), false);
});

/** Every .tsx file under the app's source. */
function screens(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return screens(path);
    return name.endsWith('.tsx') ? [path] : [];
  });
}

test('the interface has no glow shadows (a shadow with no offset is a glow)', () => {
  screens(SRC).forEach((file) => {
    const hit = readFileSync(file, 'utf8').match(GLOW_SHADOW);
    assert.equal(hit, null, `${file.slice(SRC.length + 1)} has a glow shadow`);
  });
});
