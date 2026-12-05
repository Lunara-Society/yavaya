#!/usr/bin/env node
/**
 * Make a glTF body phone-ready for Roxi's avatar layer (mobile/src/roxi/avatar).
 *
 *   node optimize.mjs in.glb out.glb [--head Head] [--clips Idle,Talk] [--max-texture 1024]
 *
 * What it does, in order:
 * 1. Refuses files that need a decoder the phone's JavaScript engine (Hermes,
 *    no WebAssembly) cannot run: Draco, meshopt, Basis/KTX2, WebP/AVIF textures.
 * 2. Removes duplicates and unused data, welds vertices, resamples animation
 *    keys, and quantizes geometry (KHR_mesh_quantization, read natively by
 *    three.js), which is what makes the file smaller without a decoder.
 * 3. Optionally shrinks textures (PNG/JPEG only) to a maximum size.
 * 4. Checks the manifest's names exist: the head bone and every clip.
 * 5. Prints a report and exits non-zero if the body is not phone-ready.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, resample, textureCompress, weld } from '@gltf-transform/functions';

/** Extensions that need a decoder the phone cannot run today (no WebAssembly in Hermes). */
const NEEDS_DECODER = ['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_texture_basisu', 'EXT_texture_webp', 'EXT_texture_avif'];
/** A mid-range phone's budget for one character: triangles and texture side. */
const BUDGET = { triangles: 60000, textureSide: 2048 };

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const [input, output] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!input || !output) {
  console.error('usage: node optimize.mjs in.glb out.glb [--head Head] [--clips Idle,Talk] [--max-texture 1024]');
  process.exit(2);
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const before = await io.readBinary(new Uint8Array(await (await import('node:fs/promises')).readFile(input)));
const sizeIn = (await import('node:fs')).statSync(input).size;
const problems = [];

const used = before.getRoot().listExtensionsUsed().map((e) => e.extensionName);
used.filter((e) => NEEDS_DECODER.includes(e)).forEach((e) => problems.push(`uses ${e}, which needs a decoder the phone cannot run; export without it`));

const maxTexture = Number(flag('--max-texture') ?? 0);
const steps = [dedup(), prune(), weld(), resample(), quantize()];
if (maxTexture > 0) steps.push(textureCompress({ resize: [maxTexture, maxTexture] }));
await before.transform(...steps);

const root = before.getRoot();
const triangles = root.listMeshes().reduce((sum, mesh) => sum + mesh.listPrimitives().reduce((s, p) => {
  const idx = p.getIndices();
  const count = idx ? idx.getCount() : p.getAttribute('POSITION')?.getCount() ?? 0;
  return s + Math.floor(count / 3);
}, 0), 0);
const joints = root.listSkins().flatMap((s) => s.listJoints().map((j) => j.getName()));
const clips = root.listAnimations().map((a) => {
  const ends = a.listSamplers().map((s) => {
    const t = s.getInput();
    return t ? t.getMax([])[0] : 0;
  });
  return { name: a.getName(), seconds: Math.max(0, ...ends) };
});
const textures = root.listTextures().map((t) => ({ name: t.getName() || t.getURI() || '(embedded)', size: t.getSize() ?? [0, 0], type: t.getMimeType() }));

if (triangles > BUDGET.triangles) problems.push(`${triangles} triangles is over the phone budget of ${BUDGET.triangles}`);
textures.filter((t) => Math.max(...t.size) > BUDGET.textureSide).forEach((t) => problems.push(`texture ${t.name} is ${t.size.join('x')}, over ${BUDGET.textureSide}; use --max-texture`));
const head = flag('--head');
if (head && !root.listNodes().some((n) => n.getName() === head)) problems.push(`head bone "${head}" is not in the file`);
(flag('--clips') ?? '').split(',').filter(Boolean).forEach((c) => {
  if (!clips.some((k) => k.name === c)) problems.push(`clip "${c}" is not in the file`);
});

await io.write(output, before);
const sizeOut = (await import('node:fs')).statSync(output).size;
const report = {
  input, output,
  bytes: { before: sizeIn, after: sizeOut, saved: `${Math.round((1 - sizeOut / sizeIn) * 100)}%` },
  triangles, joints, clips, textures,
  extensions: before.getRoot().listExtensionsUsed().map((e) => e.extensionName),
  phoneReady: problems.length === 0,
  problems,
};
console.log(JSON.stringify(report, null, 2));
process.exit(problems.length ? 1 : 0);
