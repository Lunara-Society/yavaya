import * as THREE from 'three';
import { clamp, ease, mix, span, type Point, type View } from './motion';

/**
 * The camera of the studio. Each picture is many exposures laid over each
 * other in light: while the shutter is open things go on moving, the eye
 * wanders over the opening of the lens, every lamp has a size, and the sky is
 * lit from another side each time. That is what gives soft shadows, contact,
 * depth and clean edges on a telephone that could never trace rays: the
 * telephone only has to draw the same small set again and again, and a film
 * may take a minute to be made.
 *
 * The exposures of every picture are the same, so nothing flickers.
 */
export type Lamp = {
  light: THREE.DirectionalLight | THREE.SpotLight;
  /** How big it is, in metres: what makes its shadow soft. */
  size: number;
};

export type Stage = {
  scene: THREE.Scene;
  /** Puts everything where it is at that second. */
  act(t: number): void;
  view(t: number): View;
  lamps: readonly Lamp[];
  /** The light that comes from everywhere: from above and from the sides, and how strong. */
  sky: { top: THREE.ColorRepresentation; side: THREE.ColorRepresentation; power: number };
  /** What casts shadows: its middle and how far it reaches. */
  reach: { at: THREE.Vector3; far: number };
  /** Brightness of the picture, and how dark its corners are. */
  grade: { exposure: number; corners: number; warm?: number };
  /** The lowest point of what matters, once the camera is where it ends. Words are written below it (`make room`). */
  foot: Point;
  /** What is heard when something lands, and when. */
  cues?: readonly { at: number; what: 'thud' | 'paper' | 'metal' | 'board' }[];
  dispose(): void;
};

/** Evenly spread numbers, the same every time (Halton). */
const halton = (index: number, base: number): number => {
  let [result, part, i] = [0, 1 / base, index + 1];
  while (i > 0) {
    result += part * (i % base);
    i = Math.floor(i / base);
    part /= base;
  }
  return result;
};
const disc = (i: number, a: number, b: number): [number, number] => {
  const [far, turn] = [Math.sqrt(halton(i, a)), halton(i, b) * Math.PI * 2];
  return [Math.cos(turn) * far, Math.sin(turn) * far];
};

const FLAT = /* glsl */ `varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const ADD = /* glsl */ `varying vec2 at; uniform sampler2D shot; void main() { gl_FragColor = vec4(min(texture2D(shot, at).rgb, vec3(24.0)), 1.0); }`;
/*
 * From light to what a screen shows. The curve is Khronos' neutral one, made
 * for things that are sold: a photo or a label keeps its own colours, and only
 * what is brighter than paper is bent. The grain keeps the dark parts from
 * showing steps once the film is compressed.
 */
const DEVELOP = /* glsl */ `
varying vec2 at; uniform sampler2D light; uniform sampler2D words; uniform float count, exposure, corners, warm, seed, lettered; uniform vec2 size;
vec3 neutral(vec3 color) {
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < 0.76) return color;
  float d = 0.24;
  float next = 1.0 - d * d / (peak + d - 0.76);
  color *= next / peak;
  float g = 1.0 - 1.0 / (0.15 * (peak - next) + 1.0);
  return mix(color, vec3(next), g);
}
float grain(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 color = texture2D(light, at).rgb / count * exposure;
  vec2 off = (at - 0.5) * vec2(min(1.0, size.x / size.y), min(1.0, size.y / size.x));
  color *= 1.0 - corners * smoothstep(0.12, 0.62, length(off));
  color *= vec3(1.0 + warm, 1.0, 1.0 - warm);
  color = neutral(max(color, 0.0));
  color = mix(color * 12.92, 1.055 * pow(max(color, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, color));
  vec2 p = at * size + vec2(mod(seed * 19.7, 511.0), mod(seed * 33.1, 509.0));
  color += (grain(p) + grain(p + 71.3) - 1.0) * 0.0095;
  if (lettered > 0.5) { vec4 ink = texture2D(words, at); color = color * (1.0 - ink.a) + ink.rgb; }
  gl_FragColor = vec4(color, 1.0);
}`;

/*
 * The sky is one lamp in another place at every exposure. On paper or wood that
 * adds up to soft light; on glass each place would show as a white dot. So the
 * first lamp of every set, which is the sky, does not shine: what shines on
 * glass is the room around it.
 */
const CALL = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
let dulled = false;
function dullSky(): void {
  if (dulled) return;
  dulled = true;
  const from = THREE.ShaderChunk.lights_fragment_begin;
  const at = from.indexOf(CALL, from.indexOf('getDirectionalLightInfo('));
  if (at < 0) return;
  const kept = `
    #if UNROLLED_LOOP_INDEX == 0
      vec3 shineBefore = reflectedLight.directSpecular;
      #ifdef USE_CLEARCOAT
        vec3 coatBefore = clearcoatSpecularDirect;
      #endif
    #endif
    ${CALL}
    #if UNROLLED_LOOP_INDEX == 0
      reflectedLight.directSpecular = shineBefore;
      #ifdef USE_CLEARCOAT
        clearcoatSpecularDirect = coatBefore;
      #endif
    #endif`;
  THREE.ShaderChunk.lights_fragment_begin = from.slice(0, at) + kept + from.slice(at + CALL.length);
}

export type Lens = ReturnType<typeof createLens>;

export function createLens(canvas: HTMLCanvasElement | OffscreenCanvas) {
  dullSky();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;
  // Photos and labels are looked at from the side.
  const sharpest = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const target = (samples: number, depth: boolean) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, samples, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const shot = target(0, true);
  const quick = target(4, true);
  const light = target(0, false);
  const letters = new THREE.CanvasTexture(new OffscreenCanvas(4, 4) as unknown as HTMLCanvasElement);
  letters.colorSpace = THREE.NoColorSpace;
  letters.premultiplyAlpha = true;
  letters.generateMipmaps = false;
  letters.minFilter = THREE.LinearFilter;

  const flat = new THREE.PlaneGeometry(2, 2);
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const paper = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, more: Partial<THREE.ShaderMaterialParameters> = {}) => new THREE.Mesh(flat, new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...more }));
  const add = paper(ADD, { shot: { value: shot.texture } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
  const develop = paper(DEVELOP, { light: { value: light.texture }, words: { value: letters }, count: { value: 1 }, exposure: { value: 1 }, corners: { value: 0 }, warm: { value: 0 }, seed: { value: 0 }, lettered: { value: 0 }, size: { value: new THREE.Vector2(1, 1) } });
  const draw = (mesh: THREE.Mesh, into: THREE.WebGLRenderTarget | null) => {
    renderer.setRenderTarget(into);
    renderer.render(mesh, eye);
  };

  const camera = new THREE.PerspectiveCamera();
  const [reach, side, up, aim, look] = Array.from({ length: 5 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const [top, low] = [new THREE.Color(), new THREE.Color()];
  /** The sky: one lamp that is somewhere else at every exposure. */
  const dome = new THREE.DirectionalLight('#fff', 1);
  dome.castShadow = true;
  dome.shadow.mapSize.set(1024, 1024);
  /** While somebody is still choosing there is one exposure, and the sky has no shadow. */
  const hemisphere = new THREE.HemisphereLight('#fff', '#fff', 1);
  let stage: Stage | null = null;
  let homes: THREE.Vector3[] = [];
  let [width, height] = [4, 4];
  let count = 0;
  /** How much of the picture, from its bottom, the words need, from which second, and how much of it the set leaves free by itself. */
  let room = { needs: 0, from: 0, free: 0 };

  const place = (view: View, i: number, still: boolean, t = 0) => {
    camera.fov = view.fov;
    camera.aspect = width / height;
    camera.near = 0.03;
    camera.far = 400;
    camera.up.set(0, 1, 0);
    camera.position.set(...view.from);
    camera.lookAt(look.set(...view.to));
    camera.rotateZ(((view.roll ?? 0) * Math.PI) / 180);
    camera.updateProjectionMatrix();
    const matrix = camera.projectionMatrix.elements;
    if (room.needs > room.free) {
      // The picture draws up towards its top edge, as when a photographer leaves space for a title.
      const k = mix(1, (1 - room.needs) / (1 - room.free), ease.travel(span(t, room.from - 0.7, room.from + 0.5)));
      matrix[0]! *= k;
      matrix[5]! *= k;
      matrix[9]! -= 1 - k;
    }
    if (!still) {
      matrix[8]! -= (2 * (halton(i, 2) - 0.5) * 1.15) / width;
      matrix[9]! -= (2 * (halton(i, 3) - 0.5) * 1.15) / height;
      if (view.open) {
        // The eye moves over the lens, and what is sharp stays where it was.
        camera.updateMatrixWorld();
        const far = -reach.set(...(view.sharp ?? view.to)).applyMatrix4(camera.matrixWorldInverse).z;
        const [x, y] = disc(i, 5, 7).map((value) => value * view.open!) as [number, number];
        camera.translateX(x);
        camera.translateY(y);
        matrix[8]! -= (matrix[0]! * x) / far;
        matrix[9]! -= (matrix[5]! * y) / far;
      }
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };

  const shine = (i: number, still: boolean) => {
    const own = stage!;
    own.lamps.forEach((lamp, n) => {
      const home = homes[n]!;
      lamp.light.position.copy(home);
      if (still) return;
      aim.copy(lamp.light.target.position).sub(home).normalize();
      side.crossVectors(aim, Math.abs(aim.y) > 0.95 ? up.set(1, 0, 0) : up.set(0, 1, 0)).normalize();
      up.crossVectors(side, aim);
      const [x, y] = disc(i + n * 17, 11, 13).map((value) => value * lamp.size) as [number, number];
      lamp.light.position.addScaledVector(side, x).addScaledVector(up, y);
    });
    // It stays on the set, unlit, so that the lamps after it keep their places.
    dome.shadow.autoUpdate = !still;
    hemisphere.visible = still;
    if (still) dome.intensity = 0;
    if (still) return;
    // Every direction above the ground as likely as another: its share of the light is what a real sky gives.
    const [high, turn] = [halton(i, 17) * 0.97 + 0.03, halton(i, 19) * Math.PI * 2];
    const flatness = Math.sqrt(1 - high * high);
    dome.position.copy(own.reach.at).add(aim.set(Math.cos(turn) * flatness, high, Math.sin(turn) * flatness).multiplyScalar(own.reach.far * 2.2));
    dome.color.copy(low).lerp(top, high);
    dome.intensity = own.sky.power * 2;
  };

  const wide = (shadow: THREE.DirectionalLightShadow, far: number) => {
    Object.assign(shadow.camera, { left: -far, right: far, top: far, bottom: -far, near: 0.1, far: far * 6 });
    shadow.camera.updateProjectionMatrix();
  };

  return {
    renderer,
    sharpest,
    resize(w: number, h: number) {
      if (w === width && h === height) return;
      [width, height] = [w, h];
      renderer.setSize(w, h, false);
      [shot, quick, light].forEach((one) => one.setSize(w, h));
      (develop.material as THREE.ShaderMaterial).uniforms.size!.value.set(w, h);
      count = 0;
    },
    /** Puts a set in front of the camera. The one that was there is taken down by whoever built it. */
    enter(next: Stage) {
      stage = next;
      homes = next.lamps.map((lamp) => lamp.light.position.clone());
      top.set(next.sky.top);
      low.set(next.sky.side);
      dome.target.position.copy(next.reach.at);
      wide(dome.shadow, next.reach.far);
      dome.shadow.bias = -0.0004 * next.reach.far;
      dome.shadow.normalBias = 0.012 * next.reach.far;
      hemisphere.color.copy(top);
      hemisphere.groundColor.copy(low).multiplyScalar(0.45);
      hemisphere.intensity = next.sky.power * 2.4;
      next.scene.add(dome, dome.target, hemisphere);
      next.lamps.forEach(({ light: lamp }) => {
        if (lamp instanceof THREE.DirectionalLight) wide(lamp.shadow, next.reach.far);
        next.scene.add(lamp, lamp.target);
      });
      Object.assign((develop.material as THREE.ShaderMaterial).uniforms, { exposure: { value: next.grade.exposure }, corners: { value: next.grade.corners }, warm: { value: next.grade.warm ?? 0 } });
      count = 0;
    },
    /** Leaves the lower part of the picture to the words, from the second when they come. */
    makeRoom(needs: number, from: number, end: number) {
      room = { needs: 0, from, free: 0 };
      if (!needs) return;
      stage!.act(end);
      place(stage!.view(end), 0, true, end);
      camera.updateMatrixWorld();
      const foot = reach.set(...stage!.foot).project(camera);
      room = { needs, from, free: clamp((foot.y + 1) / 2, 0, 0.9) };
    },
    /** What is written over the picture: drawn elsewhere, on a sheet of the picture's size. */
    write(sheet: OffscreenCanvas | HTMLCanvasElement | null) {
      const { uniforms } = develop.material as THREE.ShaderMaterial;
      uniforms.lettered!.value = sheet ? 1 : 0;
      if (!sheet) return;
      if (letters.image !== sheet) {
        letters.dispose();
        letters.image = sheet as HTMLCanvasElement;
      }
      letters.needsUpdate = true;
    },
    /** One quick look, for whoever is still choosing. */
    glance(t: number) {
      stage!.act(t);
      place(stage!.view(t), 0, true, t);
      shine(0, true);
      renderer.setRenderTarget(quick);
      renderer.clear();
      renderer.render(stage!.scene, camera);
      (add.material as THREE.ShaderMaterial).uniforms.shot!.value = quick.texture;
      renderer.setRenderTarget(light);
      renderer.setClearColor(0, 1);
      renderer.clear();
      draw(add, light);
      count = 1;
    },
    /** Opens a new picture. */
    open() {
      renderer.setRenderTarget(light);
      renderer.setClearColor(0, 1);
      renderer.clear();
      count = 0;
    },
    /** Lets light in once more. `i` says which exposure of the picture it is. */
    expose(t: number, i: number) {
      stage!.act(t);
      place(stage!.view(t), i, false, t);
      shine(i, false);
      renderer.setRenderTarget(shot);
      renderer.clear();
      renderer.render(stage!.scene, camera);
      (add.material as THREE.ShaderMaterial).uniforms.shot!.value = shot.texture;
      draw(add, light);
      count += 1;
    },
    /** What has been gathered, on the canvas. */
    develop(seed = 0) {
      const { uniforms } = develop.material as THREE.ShaderMaterial;
      uniforms.count!.value = Math.max(1, count);
      uniforms.seed!.value = seed;
      draw(develop, null);
    },
    /** Waits until the telephone has really drawn what it was asked for. Without this it would be asked for a whole film at once. */
    async drawn() {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!fence) return;
      gl.flush();
      while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise((next) => setTimeout(next, 1));
      gl.deleteSync(fence);
    },
    dispose() {
      [shot, quick, light].forEach((one) => one.dispose());
      letters.dispose();
      flat.dispose();
      [add, develop].forEach((one) => (one.material as THREE.Material).dispose());
      renderer.dispose();
    },
  };
}
