/* eslint-disable ts-patterns/no-magic-numbers -- vertex strides (3 for xyz, 2 for uv), the half-plane offset 0.5 and the triangle corner swap are geometry, written once */
/* eslint-disable ts-patterns/no-param-reassign -- three.js geometry, uniforms and transforms are updated in place every frame */
/**
 * Her definitive body today: Roxi's photograph on the same fine mesh as in 2D
 * (nexus/roxiPuppet.ts), so she breathes, shifts her weight, turns toward a
 * district and nods in the 3D room too. Every pixel is still her photograph;
 * only the mesh bends (identity lock). A unit tall plane centred on its own
 * origin, placed by its feet.
 */
import * as THREE from 'three';
import { ROXI_ASPECT } from '../../nexus/gravity.ts';
import { CALM_MIND, INDICES as ROXI_INDICES, PHOTO, TEX as ROXI_TEX, deform, poseAt } from '../../nexus/roxiPuppet.ts';
import type { AvatarAdapter, Drive } from './adapter.ts';
import { ROXI_PHOTO, type AvatarManifest } from './manifest.ts';

const ROXI_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ROXI_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uRim;
uniform float uTime;
uniform float uMaterialize;
uniform float uAlpha;
uniform vec2 uTexel;
uniform vec3 uGrade;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.4) discard;
  float edge = 0.0;
  edge += 1.0 - texture2D(uMap, vUv + vec2(uTexel.x * 3.0, 0.0)).a;
  edge += 1.0 - texture2D(uMap, vUv - vec2(uTexel.x * 3.0, 0.0)).a;
  edge += 1.0 - texture2D(uMap, vUv + vec2(0.0, uTexel.y * 3.0)).a;
  edge = clamp(edge, 0.0, 1.0);
  // Her entrance (AX-D080): from the head down through a soft edge, exactly as the 2D stage draws
  // it. The old block dissolve covered her face in squares on the phone (identity lock).
  float fromTop = 1.0 - vUv.y;
  float m = uMaterialize * 1.14;
  float built = smoothstep(m, m - 0.14, fromTop);
  if (built < 0.01) discard;
  // Lit by the room (AX-D072): a light grade toward the key light's colour, and her boots a little
  // darker where they meet the floor. Her pixels are only lit, never redrawn.
  vec3 lit = mix(c.rgb, c.rgb * uGrade, 0.2) * mix(0.8, 1.0, smoothstep(0.0, 0.07, vUv.y));
  // A light from above (AX-D078): her hair and shoulders catch it, so she stands out from the dark wall.
  // Nearly white (AX-D081): the warmer one, on top of the missing colour conversion, reddened her face.
  lit *= mix(vec3(1.0), vec3(1.05, 1.04, 1.02), smoothstep(0.6, 0.95, vUv.y));
  // Her rim is steady light, no pulse (the design standard bans constant pulsing).
  vec3 col = lit + uRim * edge * 0.3;
  gl_FragColor = vec4(col, uAlpha * built);
  // Her photograph is read as sRGB, which three.js turns into linear light; this turns it back for the
  // screen (AX-D081). Without it her picture was darkened twice and her skin went orange-red.
  #include <colorspace_fragment>
}`;

/** Below this opacity she is not drawn at all. */
const HIDDEN_BELOW = 0.02;

/** The photograph's mesh: the 2D puppet's grid as a unit tall plane. */
export function puppetGeometry(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(ROXI_TEX.length * 3);
  const uv = new Float32Array(ROXI_TEX.length * 2);
  ROXI_TEX.forEach((t, k) => {
    pos[k * 3] = t.x / PHOTO.w - 0.5;
    pos[k * 3 + 1] = 0.5 - t.y / PHOTO.h;
    uv[k * 2] = t.x / PHOTO.w;
    uv[k * 2 + 1] = 1 - t.y / PHOTO.h;
  });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  // The 2D mesh's triangles turn clockwise on screen; three.js draws only counter-clockwise faces
  // by default, so each triangle's last two corners are swapped (otherwise she would be invisible).
  g.setIndex(ROXI_INDICES.map((_, k) => ROXI_INDICES[k - (k % 3) + [0, 2, 1][k % 3]]));
  return g;
}

export type PuppetAvatar = AvatarAdapter & { readonly material: THREE.ShaderMaterial; setTexture(tex: THREE.Texture): void };

export function makePuppetAvatar(texture: THREE.Texture, rim: string, manifest: AvatarManifest = ROXI_PHOTO): PuppetAvatar {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture }, uRim: { value: new THREE.Color(rim) }, uTime: { value: 0 },
      uMaterialize: { value: 0 }, uAlpha: { value: 1 }, uTexel: { value: new THREE.Vector2(1 / PHOTO.w, 1 / PHOTO.h) },
      uGrade: { value: new THREE.Color(1, 1, 1) },
    },
    vertexShader: ROXI_VERT, fragmentShader: ROXI_FRAG, transparent: true,
  });
  const mesh = new THREE.Mesh(puppetGeometry(), material);
  mesh.renderOrder = 1;
  // The mesh moves a little every frame; never culled for a stale bounding box.
  mesh.frustumCulled = false;
  const attr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = attr.array as Float32Array;
  return {
    manifest,
    object: mesh,
    material,
    setTexture(tex) {
      material.uniforms.uMap.value = tex;
    },
    place(feet, height, opacity, materialize) {
      mesh.position.set(feet.x, feet.y + height / 2, feet.z);
      mesh.scale.set(height * ROXI_ASPECT, height, 1);
      material.uniforms.uAlpha.value = opacity;
      material.uniforms.uMaterialize.value = materialize;
      mesh.visible = opacity > HIDDEN_BELOW;
    },
    drive(d: Drive) {
      material.uniforms.uTime.value = d.t;
      if (!mesh.visible) return;
      deform(poseAt(d.t, d.mind ?? CALM_MIND, d.still)).forEach((p, k) => {
        arr[k * 3] = p.x / PHOTO.w - 0.5;
        arr[k * 3 + 1] = 0.5 - p.y / PHOTO.h;
      });
      attr.needsUpdate = true;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
