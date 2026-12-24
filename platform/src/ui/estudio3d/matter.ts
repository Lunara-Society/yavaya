import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * What the sets are made of. Every surface is worked out by the telephone
 * itself, once, from a few lines of arithmetic: there is no picture to
 * download, and nobody else's texture in what a member makes.
 */
const NOISE = /* glsl */ `
varying vec2 at; uniform vec3 a, b, c; uniform float kind;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/* Repeats every "tile" cells, so that a surface has no seam. */
float noise(vec2 p, vec2 tile) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float n00 = hash(mod(i, tile)), n10 = hash(mod(i + vec2(1, 0), tile)), n01 = hash(mod(i + vec2(0, 1), tile)), n11 = hash(mod(i + vec2(1, 1), tile));
  return mix(mix(n00, n10, f.x), mix(n01, n11, f.x), f.y); }
float clouds(vec2 p, vec2 tile) { float sum = 0.0, part = 0.5; for (int i = 0; i < 6; i++) { sum += part * noise(p, tile); p *= 2.0; tile *= 2.0; part *= 0.5; } return sum; }
`;
type Recipe = 'wood' | 'plaster' | 'linen' | 'kraft' | 'stone' | 'asphalt' | 'earth';
/** Each one leaves the colour in rgb and how high the surface stands in a. */
const RECIPES: Record<Recipe, string> = {
  /* Four boards, each one cut from another trunk. */
  wood: `
    float board = floor(at.y * 4.0); float inside = fract(at.y * 4.0); float own = hash(vec2(board, 3.7));
    vec2 p = vec2(at.x * 3.0 + own * 9.0, inside);
    float bend = clouds(vec2(at.x * 4.0, inside * 2.0 + board * 7.0), vec2(4.0, 64.0));
    float rings = fract((inside * (3.0 + own * 3.0) + bend * 2.6 + own * 5.0) * 2.4);
    rings = smoothstep(0.0, 0.75, rings) * (1.0 - smoothstep(0.82, 1.0, rings));
    float fibre = clouds(vec2(at.x * 10.0, at.y * 220.0), vec2(10.0, 220.0));
    float pores = smoothstep(0.62, 0.8, noise(vec2(at.x * 60.0, at.y * 420.0), vec2(60.0, 420.0)));
    vec3 color = mix(a, b, clamp(rings * 0.62 + (fibre - 0.5) * 0.7 + 0.12, 0.0, 1.0)) * (0.82 + own * 0.32);
    color *= 1.0 - pores * 0.22;
    float gap = smoothstep(0.0, 0.012, inside) * smoothstep(0.0, 0.012, 1.0 - inside);
    float high = 0.55 + (fibre - 0.5) * 0.35 - rings * 0.1 - pores * 0.25;
    gl_FragColor = vec4(color * mix(0.16, 1.0, gap), high * gap);`,
  plaster: `
    float big = clouds(at * 5.0, vec2(5.0)); float hand = clouds(vec2(at.x * 9.0 + big * 1.5, at.y * 22.0), vec2(9.0, 22.0)); float fine = clouds(at * 90.0, vec2(90.0));
    vec3 color = mix(a, b, clamp(big * 0.9 + hand * 0.35 - 0.2, 0.0, 1.0));
    gl_FragColor = vec4(color * (0.955 + fine * 0.09), big * 0.35 + hand * 0.45 + fine * 0.22);`,
  linen: `
    vec2 p = at * 150.0; float slub = clouds(vec2(at.x * 24.0, at.y * 150.0), vec2(24.0, 150.0)); float slub2 = clouds(vec2(at.x * 150.0, at.y * 24.0), vec2(150.0, 24.0));
    float over = step(0.5, fract((floor(p.x) + floor(p.y)) * 0.5));
    float warp = sin(fract(p.x) * 3.14159) * (0.75 + slub2 * 0.5), weft = sin(fract(p.y) * 3.14159) * (0.75 + slub * 0.5);
    float high = mix(max(warp, weft * 0.7), max(weft, warp * 0.7), over);
    gl_FragColor = vec4(mix(b, a, clamp(high * 0.75 + slub * 0.35, 0.0, 1.0)), high);`,
  kraft: `
    float big = clouds(at * 6.0, vec2(6.0)); float fibre = clouds(vec2(at.x * 160.0, at.y * 22.0), vec2(160.0, 22.0)); float fleck = smoothstep(0.8, 0.9, noise(vec2(at.x * 190.0, at.y * 70.0), vec2(190.0, 70.0)));
    vec3 color = mix(a, b, clamp(big * 0.5 + fibre * 0.55 - 0.05, 0.0, 1.0)); color = mix(color, c, fleck * 0.35);
    gl_FragColor = vec4(color, fibre * 0.7 + big * 0.3);`,
  stone: `
    float bend = clouds(at * 4.0, vec2(4.0)); float cloud = clouds(at * 7.0 + bend, vec2(7.0));
    float vein = 1.0 - abs(clouds(at * 3.0 + bend * 1.4, vec2(3.0)) * 2.0 - 0.98) * 9.0; vein = clamp(vein, 0.0, 1.0); vein *= vein * smoothstep(0.35, 0.6, cloud);
    vec3 color = mix(a, b, smoothstep(0.25, 0.75, cloud)); color = mix(color, c, vein * 0.8);
    gl_FragColor = vec4(color, 0.5 + vein * 0.04);`,
  asphalt: `
    float big = clouds(at * 4.0, vec2(4.0)); float grit = hash(floor(at * 420.0)); float grit2 = noise(at * 180.0, vec2(180.0));
    vec3 color = mix(a, b, clamp(grit * 0.55 + big * 0.5 - 0.1, 0.0, 1.0));
    gl_FragColor = vec4(color, grit * 0.5 + grit2 * 0.5);`,
  earth: `
    float big = clouds(at * 6.0, vec2(6.0)); float fine = clouds(at * 70.0, vec2(70.0));
    gl_FragColor = vec4(mix(a, b, clamp(big * 0.8 + fine * 0.6 - 0.25, 0.0, 1.0)), fine * 0.7 + big * 0.3);`,
};
const COLOR = (recipe: Recipe) => `${NOISE} void main() { ${RECIPES[recipe]} gl_FragColor.a = 1.0; }`;
const HEIGHT = (recipe: Recipe) => `${NOISE} void main() { ${RECIPES[recipe]} gl_FragColor = vec4(vec3(gl_FragColor.a), 1.0); }`;

export type Kit = ReturnType<typeof createKit>;
type Skin = { colors: readonly [string, string, string?]; repeat?: readonly [number, number]; bump?: number; rough?: number; size?: number };

export function createKit(renderer: THREE.WebGLRenderer, sharpest: number) {
  const kept: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(thing: T): T => {
    kept.push(thing);
    return thing;
  };
  const flat = keep(new THREE.PlaneGeometry(2, 2));
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const bake = (fragmentShader: string, colors: Skin['colors'], size: number): THREE.Texture => {
    const [a, b, c] = [colors[0], colors[1], colors[2] ?? colors[0]].map((color) => new THREE.Color(color));
    const material = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, uniforms: { a: { value: a }, b: { value: b }, c: { value: c } }, depthTest: false, toneMapped: false });
    const into = keep(new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: sharpest, depthBuffer: false }));
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(into);
    renderer.render(new THREE.Mesh(flat, material), eye);
    renderer.setRenderTarget(before);
    material.dispose();
    return into.texture;
  };

  /** A surface, as the light finds it. */
  const skin = (recipe: Recipe, { colors, repeat = [1, 1], bump = 1, rough = 0.8, size = 1024 }: Skin): THREE.MeshStandardMaterial => {
    const [map, high] = [bake(COLOR(recipe), colors, size), bake(HEIGHT(recipe), colors, size)];
    [map, high].forEach((texture) => texture.repeat.set(...(repeat as [number, number])));
    return keep(new THREE.MeshStandardMaterial({ map, bumpMap: high, bumpScale: bump, roughness: rough, metalness: 0 }));
  };
  const plain = (color: THREE.ColorRepresentation, rough = 0.6, more: THREE.MeshPhysicalMaterialParameters = {}): THREE.MeshPhysicalMaterial => keep(new THREE.MeshPhysicalMaterial({ color, roughness: rough, ...more }));
  /** Real metals, as they send light back (their colour is the light's, not a paint's). */
  const metal = (which: 'gold' | 'copper' | 'steel', rough = 0.2): THREE.MeshPhysicalMaterial => plain({ gold: '#ffdc94', copper: '#f6bfa2', steel: '#f3f4f5' }[which], rough, { metalness: 1, envMapIntensity: which === 'steel' ? 1.9 : 1.5 });

  /** A photo or something drawn, as ink on paper. */
  const print = (source: CanvasImageSource & { width: number; height: number }): THREE.Texture => {
    const texture = keep(new THREE.CanvasTexture(source as HTMLCanvasElement));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = sharpest;
    return texture;
  };

  /** The room that shiny things reflect: big soft lamps in the dark. */
  const room = (panels: readonly { at: readonly [number, number, number]; size: readonly [number, number]; color: THREE.ColorRepresentation; power: number }[], air: THREE.ColorRepresentation, power: number): THREE.Texture => {
    const inside = new THREE.Scene();
    inside.background = new THREE.Color(air).multiplyScalar(power);
    const made = panels.map(({ at, size, color, power: strong }) => {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strong), side: THREE.DoubleSide }));
      panel.position.set(...at);
      panel.lookAt(0, 0, 0);
      inside.add(panel);
      return panel;
    });
    const maker = new THREE.PMREMGenerator(renderer);
    const seen = keep(maker.fromScene(inside, 0.02, 0.1, 60));
    maker.dispose();
    made.forEach((panel) => { panel.geometry.dispose(); (panel.material as THREE.Material).dispose(); });
    return seen.texture;
  };

  const solid = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], at: readonly [number, number, number] = [0, 0, 0]): THREE.Mesh => {
    const mesh = new THREE.Mesh(keep(geometry), material);
    mesh.position.set(...at);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const box = (w: number, h: number, d: number, round: number, material: THREE.Material | THREE.Material[], at?: readonly [number, number, number]): THREE.Mesh => solid(round ? new RoundedBoxGeometry(w, h, d, 4, round) : new THREE.BoxGeometry(w, h, d), material, at);

  /** A lamp that casts a shadow. Its size is given where the set says its lamps. */
  const sun = (color: THREE.ColorRepresentation, power: number, from: readonly [number, number, number], to: readonly [number, number, number] = [0, 0, 0], detail = 2048): THREE.DirectionalLight => {
    const lamp = new THREE.DirectionalLight(color, power);
    lamp.position.set(...from);
    lamp.target.position.set(...to);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(detail, detail);
    lamp.shadow.bias = -0.0006;
    lamp.shadow.normalBias = 0.012;
    return lamp;
  };
  const spot = (color: THREE.ColorRepresentation, power: number, from: readonly [number, number, number], to: readonly [number, number, number], angle: number, soft = 0.6, detail = 1024): THREE.SpotLight => {
    const lamp = new THREE.SpotLight(color, power, 0, angle, soft, 2);
    lamp.position.set(...from);
    lamp.target.position.set(...to);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(detail, detail);
    lamp.shadow.bias = -0.0008;
    lamp.shadow.normalBias = 0.02;
    lamp.shadow.camera.near = 0.2;
    lamp.shadow.camera.far = 40;
    return lamp;
  };

  return { keep, skin, plain, metal, print, room, solid, box, sun, spot, dispose: () => { kept.splice(0).forEach((thing) => thing.dispose()); } };
}
