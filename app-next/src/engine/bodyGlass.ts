import * as THREE from 'three';
import { BODY } from './bodyMesh.ts';

/** Unpacks the body's shape (bodyMesh.ts says how it is packed): each point, where it looks and the zone it belongs to. */
const POSITION_SCALE = 30000;
const NORMAL_SCALE = 127;
const POSITION_BYTES = 6;
const NORMAL_BYTES = 4;

export function decodeBody(): THREE.BufferGeometry {
  const text = atob(BODY.data);
  const bytes = Uint8Array.from(text, (char) => char.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const normals = BODY.vertices * POSITION_BYTES;
  const indices = normals + BODY.vertices * NORMAL_BYTES;
  // Four numbers per vertex keep each one on a boundary phones read quickly.
  const position = new Float32Array(BODY.vertices * 3);
  const normal = new Float32Array(BODY.vertices * 3);
  const zone = new Float32Array(BODY.vertices);
  Array.from({ length: BODY.vertices }, (_, i) => i).forEach((i) => {
    [0, 1, 2].forEach((k) => {
      position[i * 3 + k] = view.getInt16(i * POSITION_BYTES + k * 2, true) / POSITION_SCALE;
      normal[i * 3 + k] = view.getInt8(normals + i * NORMAL_BYTES + k) / NORMAL_SCALE;
    });
    zone[i] = view.getInt8(normals + i * NORMAL_BYTES + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('zone', new THREE.BufferAttribute(zone, 1));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes.buffer.slice(indices, indices + BODY.triangles * 6)), 1));
  return geometry;
}
