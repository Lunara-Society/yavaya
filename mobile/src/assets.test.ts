/**
 * Android packs bundled pictures as resources named by their path without the
 * extension, lowercased, with folders joined by "_" and every other character
 * dropped (React Native's getAndroidResourceIdentifier: assets/nexus/roxi.png
 * becomes nexus_roxi, and so does roxi.webp). Two files with the same name
 * collide and the release build fails with "Duplicate resources" (the first
 * 0.7.1 build).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const LEGAL = new Set('abcdefghijklmnopqrstuvwxyz0123456789_');

/** The Android resource name React Native gives a bundled asset. */
function resourceName(rel: string): string {
  const base = rel.slice(0, rel.length - extname(rel).length).toLowerCase().split('/').join('_');
  return Array.from(base).filter((c) => LEGAL.has(c)).join('');
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

test('no two bundled assets share an Android resource name', () => {
  const seen = new Map<string, string>();
  const clashes: string[] = [];
  files(root).forEach((path) => {
    const rel = relative(root, path);
    const key = resourceName(rel);
    const other = seen.get(key);
    if (other) clashes.push(`${other} and ${rel}`);
    seen.set(key, rel);
  });
  assert.deepEqual(clashes, []);
});
