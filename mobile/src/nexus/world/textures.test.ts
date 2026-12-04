/* eslint-disable ts-patterns/no-magic-numbers -- file signatures are fixed byte values */
/**
 * The phone's 3D room uploads pictures through expo-gl, whose image decoder
 * reads only PNG and JPEG (stb_image built with STBI_ONLY_PNG / STBI_ONLY_JPEG).
 * A WebP there decodes to nothing; the empty pointer then reaches
 * glTexSubImage2D and the graphics driver crashes the app (app 0.7.0).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const nexus = join(here, '..');
const PNG = [0x89, 0x50, 0x4e, 0x47];
const JPEG = [0xff, 0xd8, 0xff];

function startsWith(bytes: Buffer, sig: number[]): boolean {
  return sig.every((b, i) => bytes[i] === b);
}

test('the 3D room picture is a PNG or JPEG the phone can decode', () => {
  const art = readFileSync(join(nexus, 'art.ts'), 'utf8');
  const decl = "export const ROXI_GL = require('";
  const at = art.indexOf(decl);
  assert.ok(at >= 0, 'art.ts declares ROXI_GL, the picture the 3D room uploads');
  const from = at + decl.length;
  const path = art.slice(from, art.indexOf("'", from));
  const bytes = readFileSync(join(nexus, path));
  assert.ok(startsWith(bytes, PNG) || startsWith(bytes, JPEG), `${path} must be PNG or JPEG`);
});

test('the 3D room loads ROXI_GL, not the WebP used by the 2D stage', () => {
  const world = readFileSync(join(nexus, 'NexusWorld.tsx'), 'utf8');
  assert.ok(world.includes('loadTexture(ROXI_GL'));
  assert.ok(!world.includes('loadTexture(ROXI_ART'));
});
