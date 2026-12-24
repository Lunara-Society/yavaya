import * as THREE from 'three';
import type { Kit } from '../matter';

/** A palm leaf that nobody sees: only its shadow. */
function palmLeaf(blades: number, long: number): THREE.BufferGeometry {
  const points: number[] = [];
  for (let i = 0; i < blades; i += 1) {
    const at = i / (blades - 1);
    const reach = Math.sin(Math.PI * (0.12 + at * 0.8)) * long * 0.52;
    const [y, thick] = [at * long, long * 0.017];
    for (const side of [-1, 1]) points.push(0, y - thick, 0, 0, y + thick, 0, side * reach, y + reach * 0.55, 0.02 * side);
  }
  points.push(-0.008, 0, 0, 0.008, 0, 0, 0, long, 0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A plant in front of the lamp, moved by a little wind. `at`: x, y, z, how long, and how it leans. */
export function plant(kit: Kit, at: readonly (readonly [number, number, number, number, number])[], face: readonly [number, number] = [-0.3, 0.5]) {
  const unseen = kit.keep(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, depthWrite: false }));
  const leaves = at.map(([x, y, z, long, turn], i) => {
    const mesh = kit.solid(palmLeaf(17, long), unseen, [x, y, z]);
    mesh.receiveShadow = false;
    return { mesh, turn, own: i * 1.7 };
  });
  return {
    meshes: leaves.map(({ mesh }) => mesh),
    blow(t: number) {
      leaves.forEach(({ mesh, turn, own }) => mesh.rotation.set(face[0] + Math.sin(t * 0.7 + own) * 0.05, face[1], turn + Math.sin(t * 0.9 + own) * 0.05 + Math.sin(t * 2.1 + own * 2) * 0.016));
    },
  };
}

/** A photo printed on paper with a white border, lying flat and looking up. Its long side measures `long`. */
export function printed(kit: Kit, photo: HTMLCanvasElement, long: number, border = 0.045): THREE.Group {
  const k = long / Math.max(photo.width, photo.height);
  const [w, h] = [photo.width * k, photo.height * k];
  const edge = long * border;
  const group = new THREE.Group();
  const paper = kit.box(w + edge * 2, 0.006, h + edge * 2, 0, kit.plain('#f6f2ea', 0.75));
  const face = kit.solid(new THREE.PlaneGeometry(w, h), kit.keep(new THREE.MeshPhysicalMaterial({ map: kit.print(photo), roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.28 })), [0, 0.0036, 0]);
  face.rotation.x = -Math.PI / 2;
  face.castShadow = false;
  group.add(paper, face);
  return group;
}
