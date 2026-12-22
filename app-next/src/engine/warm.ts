import type * as THREE from 'three';

/**
 * A phone makes each paint (a compiled shader) the first time something is painted with it, and until it is made nothing
 * else moves. A scene with twelve of them used to hold the whole app for as long as all twelve take. Now each of its first
 * pictures makes one, and is wiped away; the first that is seen has them all.
 */
type Draw = (scene: THREE.Object3D, camera: THREE.Camera) => void;
type Painted = THREE.Object3D & { material?: THREE.Material | THREE.Material[] };

/** Two things painted alike share what the phone makes: what tells them apart is what three itself looks at. */
function paintOf(node: Painted): string | null {
  const material = Array.isArray(node.material) ? node.material[0] : node.material;
  if (!material) return null;
  const { fragmentShader = material.uuid, defines = {} } = material as THREE.ShaderMaterial;
  const instanced = Boolean((node as THREE.InstancedMesh).isInstancedMesh);
  return `${instanced}|${material.side}|${material.transparent}|${JSON.stringify(defines)}|${fragmentShader}`;
}

function paintedIn(scene: THREE.Object3D): Array<{ node: Painted; paint: string }> {
  const found: Array<{ node: Painted; paint: string }> = [];
  scene.traverseVisible((node) => {
    const paint = paintOf(node);
    if (paint !== null) found.push({ node, paint });
  });
  return found;
}

export type Warming = { draw: Draw; /** Is there still something to be made before it can be seen? */ cold: () => boolean };

/** `onScreen`: only what is shown can wait. A picture made once for later use has to be whole the first time. */
export function warmUp(draw: Draw, wipe: () => void, onScreen: () => boolean): Warming {
  const made = new Set<string>();
  let cold = true;
  return {
    cold: () => cold,
    draw(scene, camera) {
      if (!cold || !onScreen()) { draw(scene, camera); return; }
      const all = paintedIn(scene);
      const next = all.find(({ paint }) => !made.has(paint));
      if (next) made.add(next.paint);
      const began = Date.now();
      console.warn(`[watch] paint ${made.size} begins: ${next?.paint.replace(/\s+/g, ' ').slice(-150)}`);
      // Hidden by itself and not with what hangs from it, which may be painted already.
      const waiting = all.filter(({ paint }) => !made.has(paint)).map(({ node }) => ({ node, layers: node.layers.mask }));
      waiting.forEach(({ node }) => node.layers.disableAll());
      try { draw(scene, camera); } finally { waiting.forEach(({ node, layers }) => { node.layers.mask = layers; }); }
      cold = waiting.length > 0;
      if (cold) wipe();
      console.warn(`[watch] paint ${made.size} said in ${Date.now() - began} ms`);
    },
  };
}
