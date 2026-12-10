/**
 * Models made in Blender, packed into code by tools/3d/pack-model.mjs (AX-D077).
 *
 * A packed part is its corners as 16-bit numbers inside the part's own box, one palette
 * byte per corner for its colour, and the triangles as an index, all base64 text. Decoding
 * gives an indexed geometry with a colour per vertex; the kit's `painted` bakes the
 * miniature look into it like any other piece. Each part is decoded once and reused: the
 * kit copies a geometry before it changes it.
 */
import * as THREE from 'three';
import type { P3 } from './kit.ts';

export type PackedPart = {
  /** Where the part turns, in the model's metres (three.js axes). Its corners are relative to it. */
  pivot: P3;
  /** A part that gives light: drawn unlit. */
  lit: boolean;
  min: P3;
  size: P3;
  /** The index needs 32 bits (more than 65 535 corners). */
  wide: boolean;
  positions: string;
  colors: string;
  index: string;
  triangles: number;
};

export type PackedModel = { units: 'metres'; palette: string[]; parts: Record<string, PackedPart> };

/** The largest 16-bit number: a stored corner runs from -INT16 to INT16 across the part's box. */
const INT16 = 32767;
const AXES = 3;
/** -INT16..INT16 spans twice the box's half: halve it back to 0..1. */
const HALVES = 2;

const bytes = (b64: string): Uint8Array => Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
const decoded = new WeakMap<PackedPart, THREE.BufferGeometry>();

/** One part of a packed model as geometry: positions, a colour per vertex, an index and normals. */
export function decodePart(part: PackedPart, palette: readonly string[]): THREE.BufferGeometry {
  const known = decoded.get(part);
  if (known) return known;
  const q = new Int16Array(bytes(part.positions).buffer);
  const positions = Float32Array.from(q, (v, i) => part.min[i % AXES] + ((v / INT16 + 1) / HALVES) * part.size[i % AXES]);
  const shades = palette.map((hex) => new THREE.Color(hex));
  const colors = new Float32Array(q.length);
  bytes(part.colors).forEach((k, i) => {
    const s = shades[k] ?? shades[0];
    colors.set([s.r, s.g, s.b], i * AXES);
  });
  const raw = bytes(part.index).buffer;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, AXES));
  g.setAttribute('color', new THREE.BufferAttribute(colors, AXES));
  g.setIndex(new THREE.BufferAttribute(part.wide ? new Uint32Array(raw) : new Uint16Array(raw), 1));
  g.computeVertexNormals();
  decoded.set(part, g);
  return g;
}
