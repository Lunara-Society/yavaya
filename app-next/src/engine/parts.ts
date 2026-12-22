import * as THREE from 'three';

/**
 * The matter small models are made of: walls, wood, tile, leaves. Lit by the same warm softbox from
 * the upper left and cool strip from the right as everything else, with the darkness where things
 * meet the ground, so a box reads as something standing there.
 */
export const KEY = new THREE.Vector3(-0.58, 0.66, 0.48).normalize();
export const SIDE = new THREE.Vector3(0.88, 0.2, 0.42).normalize();

const VERTEX = /* glsl */ `
  attribute vec3 tint; attribute vec4 fact;
  varying vec3 vNormal, vAt, vEye, vTint, vSize, vPlace; varying vec4 vFact;
  void main() {
    #ifdef USE_INSTANCING
      mat4 own = instanceMatrix;
    #else
      mat4 own = mat4(1.);
    #endif
    vSize = vec3(length(own[0].xyz), length(own[1].xyz), length(own[2].xyz));
    vec4 p = own * vec4(position, 1.);
    vec4 seen = modelViewMatrix * p;
    vNormal = normalize(normalMatrix * mat3(own) * (normal / (vSize * vSize)));
    vAt = position; vEye = -seen.xyz; vTint = tint; vFact = fact; vPlace = p.xyz;
    gl_Position = projectionMatrix * seen;
  }`;

/** `paint` is GLSL that may change `c` (the colour in its own right), `N` and `glow` (light it gives off), knowing `vAt`, `vSize`, `vPlace`, `vFact`. */
export function matter(paint = '', uniforms: Record<string, THREE.IUniform> = {}, extra: THREE.ShaderMaterialParameters = {}, head = ''): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    uniforms: { key: { value: KEY }, side: { value: SIDE }, ...uniforms },
    fragmentShader: /* glsl */ `
      uniform vec3 key, side;
      varying vec3 vNormal, vAt, vEye, vTint, vSize, vPlace; varying vec4 vFact;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
      ${head}
      void main() {
        vec3 N = normalize(vNormal), V = normalize(vEye), c = vTint, glow = vec3(0.);
        float shine = .10, a = 1.;
        ${paint}
        float warm = max(dot(N, key), 0.), cold = max(dot(N, side), 0.);
        vec3 lit = c * (.17 + .30 * max(N.z, 0.) + 1.35 * warm * warm * vec3(1.12, .97, .78) + cold * vec3(.24, .33, .42));
        lit *= .55 + .45 * smoothstep(0., .10, vPlace.y);
        lit += vec3(.95, .76, .48) * pow(max(dot(N, normalize(key + V)), 0.), 34.) * shine;
        gl_FragColor = vec4(pow(max(lit + glow, 0.), vec3(.84)), a);
      }`,
    ...extra,
  });
}

export type Piece = { at: [number, number, number]; size: [number, number, number]; turn?: number; tint: [number, number, number]; fact?: [number, number, number, number] };

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const UP = new THREE.Vector3(0, 1, 0);

/** Many pieces of one shape, drawn at once. `place` changes them; there can never be more than `most`. */
export function makePieces(shape: THREE.BufferGeometry, material: THREE.Material, most: number) {
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
  const fact = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  shape.setAttribute('tint', tint);
  shape.setAttribute('fact', fact);
  const mesh = new THREE.InstancedMesh(shape, material, most);
  mesh.count = 0;
  mesh.frustumCulled = false;
  const [matrix, at, size, turn] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];
  const set = (i: number, piece: Piece) => {
    turn.setFromAxisAngle(UP, piece.turn ?? 0);
    mesh.setMatrixAt(i, matrix.compose(at.set(...piece.at), turn, size.set(...piece.size)));
    tint.setXYZ(i, ...piece.tint);
    fact.setXYZW(i, ...(piece.fact ?? [0, 0, 0, 0]));
  };
  const touched = () => { mesh.instanceMatrix.needsUpdate = true; tint.needsUpdate = true; fact.needsUpdate = true; };
  return {
    mesh,
    place(pieces: readonly Piece[]) { pieces.slice(0, most).forEach((piece, i) => set(i, piece)); mesh.count = Math.min(most, pieces.length); touched(); },
    set(i: number, piece: Piece) { set(i, piece); touched(); },
  };
}

/** A roof or a wedge: one unit wide, high and deep, with its ridge along z. */
export function prism(): THREE.BufferGeometry {
  const corner = [[-0.5, 0], [0.5, 0], [0, 1]] as const;
  const at = (i: number, z: number): [number, number, number] => [corner[i]![0], corner[i]![1], z];
  const quads = range(3).flatMap((i) => { const j = (i + 1) % 3; return [at(i, -0.5), at(j, -0.5), at(j, 0.5), at(i, -0.5), at(j, 0.5), at(i, 0.5)]; });
  const ends = [at(0, 0.5), at(1, 0.5), at(2, 0.5), at(1, -0.5), at(0, -0.5), at(2, -0.5)];
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([...quads, ...ends].flat()), 3));
  shape.computeVertexNormals();
  return shape;
}

/** The dark glass everything stands on, fading into the room. `paint` may add what is drawn on it, in `p` (the point, x and z) and `c`. */
export function ground(radius: number, paint = '', uniforms: Record<string, THREE.IUniform> = {}, head = ''): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
      varying vec2 at;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
      ${head}
      void main() {
        vec2 p = vec2(at.x, -at.y);
        float r = length(p) / ${radius.toFixed(3)};
        vec3 c = mix(vec3(.030, .034, .043), vec3(.008, .010, .015), smoothstep(.1, .9, r));
        c += vec3(.24, .17, .09) * exp(-pow((p.x * .8 + p.y * .4 + ${(radius * 0.28).toFixed(3)}) * ${(2.4 / radius).toFixed(3)}, 2.)) * .07;
        float a = smoothstep(1., .55, r);
        ${paint}
        gl_FragColor = vec4(pow(max(c, 0.), vec3(.84)), a);
      }`,
    uniforms, transparent: true, depthWrite: false,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = -1;
  return mesh;
}
