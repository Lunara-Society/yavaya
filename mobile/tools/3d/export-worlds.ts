/**
 * The fifteen world miniatures as .glb files (AX-D073), for viewing them in 3D
 * and placing them on a real table with Android's Scene Viewer. The same
 * builder as the home's room (nexus/world/dioramas.ts); shader-only materials
 * become plain lit ones, since a .glb carries standard materials only.
 *
 *   node tools/3d/export-worlds.ts <out folder>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { buildDiorama } from '../../src/nexus/world/dioramas.ts';
import { CIVILIZATIONS } from '../../src/civilizations/registry.ts';

/** Node has Blob but not FileReader, which the exporter uses to pack the binary file. */
class NodeFileReader {
  result: ArrayBuffer | string | null = null;
  onloadend: (() => void) | null = null;
  readAsArrayBuffer(blob: Blob) {
    void blob.arrayBuffer().then((b) => {
      this.result = b;
      this.onloadend?.();
    });
  }
  readAsDataURL(blob: Blob) {
    void blob.arrayBuffer().then((b) => {
      this.result = `data:${blob.type};base64,${Buffer.from(b).toString('base64')}`;
      this.onloadend?.();
    });
  }
}
(globalThis as unknown as { FileReader: typeof NodeFileReader }).FileReader = NodeFileReader;

/** Materials a .glb carries well: Lambert and shader materials become matte standard ones in their own colours. */
function exportable(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) && !(o instanceof THREE.Points) && !(o instanceof THREE.Line)) return;
    const swap = (m: THREE.Material): THREE.Material => {
      if (m instanceof THREE.MeshLambertMaterial) {
        return new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.9, metalness: 0, vertexColors: m.vertexColors, flatShading: m.flatShading, transparent: m.transparent, opacity: m.opacity });
      }
      if (!(m instanceof THREE.ShaderMaterial)) return m;
      const colour = (m.uniforms?.uColor?.value as THREE.Color | undefined) ?? new THREE.Color('#7a6a58');
      return new THREE.MeshStandardMaterial({ color: colour, roughness: 0.85, metalness: 0, vertexColors: Boolean(m.vertexColors), transparent: m.transparent, opacity: m.transparent ? 0.5 : 1 });
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
}

/** Table size in AR: Scene Viewer shows a model at its real size in metres, so the widest side becomes 35 cm, resting on the table. */
const TABLE_WIDTH_M = 0.35;

function tableSized(group: THREE.Group): THREE.Group {
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const k = TABLE_WIDTH_M / Math.max(size.x, size.z);
  const centre = box.getCenter(new THREE.Vector3());
  group.position.set(-centre.x * k, -box.min.y * k, -centre.z * k);
  group.scale.setScalar(k);
  const holder = new THREE.Group();
  holder.add(group);
  return holder;
}

async function main() {
  const out = process.argv[2];
  mkdirSync(out, { recursive: true });
  const exporter = new GLTFExporter();
  for (const c of CIVILIZATIONS) {
    const { group } = buildDiorama(c.id);
    exportable(group);
    const glb = (await exporter.parseAsync(tableSized(group), { binary: true, onlyVisible: true })) as ArrayBuffer;
    writeFileSync(join(out, `${c.id}.glb`), Buffer.from(glb));
    console.log(c.id, Math.round(glb.byteLength / 1024), 'KB');
  }
}

void main();
