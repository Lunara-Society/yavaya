import * as THREE from 'three';
import { turned, type Point } from './forge.ts';

/** What the machines of the house share: water seen from above, drops, a chain of beads, and pieces that swing on a hinge. */

const [shift, back, spin, axisOf] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
/** Turned around a hinge that is in its place, and then carried away from it. */
export function swing(own: THREE.Matrix4, [x, y, z]: Point, axis: Point, angle: number, [dx, dy, dz]: Point = [0, 0, 0]): THREE.Matrix4 {
  return own.makeRotationFromQuaternion(spin.setFromAxisAngle(axisOf.set(...axis), angle)).premultiply(shift.makeTranslation(x + dx, y + dy, z + dz)).multiply(back.makeTranslation(-x, -y, -z));
}

/** A chain of small beads, one unit long from 0 up. */
export function beads(many: number, thick = 0.0034): THREE.BufferGeometry {
  const profile = Array.from({ length: many * 6 + 1 }, (_, i) => { const at = i / (many * 6); return [thick * (0.34 + 0.66 * Math.abs(Math.sin(at * many * Math.PI)) ** 0.7), at] as const; });
  return turned([[0, 0], ...profile, [0, 1]], [0, 0, 0], [0, 1, 0], 10);
}

type Look = { x: number; y: number; z: number; wide: number; stir: number; dye: number; shown: number; /** Goes round, as when it is flushed. */ turning?: number };
/** The top of some water: what is over it is seen in it, and it is never quite still. */
export function makeWater({ wide, deep, square }: { wide: number; deep: number; square: boolean }) {
  const uniforms = { time: { value: 0 }, stir: { value: 0 }, dye: { value: 0 }, turning: { value: 0 }, size: { value: new THREE.Vector2(wide / 2, deep / 2) } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 at; varying vec3 vEye; varying mat3 vTurn; void main() { at = vec2(position.x, position.z); vec4 seen = modelViewMatrix * vec4(position, 1.); vEye = -seen.xyz; vTurn = normalMatrix; gl_Position = projectionMatrix * seen; }',
    fragmentShader: /* glsl */ `
      uniform float time, stir, dye, turning; uniform vec2 size; varying vec2 at; varying vec3 vEye; varying mat3 vTurn;
      float wave(vec2 p) { return sin(p.x * 46. + time * 3.1) * .5 + sin(p.y * 61. - time * 2.6 + p.x * 20.) * .35 + sin((p.x + p.y) * 88. + time * 4.7) * .22; }
      void main() {
        vec2 q = at / size;
        float edge = ${square ? '1. - smoothstep(.985, 1., max(abs(q.x), abs(q.y)))' : '1. - smoothstep(.97, 1., length(q))'};
        float far = length(at), angle = atan(at.y, at.x);
        float whirl = sin(angle * 3. + far * 60. - time * 13.) * turning;
        vec2 e = vec2(.002, 0.);
        float much = .004 + .030 * stir;
        vec3 N = normalize(vTurn * normalize(vec3((wave(at - e.xy) - wave(at + e.xy)) * much * 6. + whirl * .10, 1., (wave(at - e.yx) - wave(at + e.yx)) * much * 6. + whirl * .08)));
        vec3 V = normalize(vEye), R = reflect(-V, N);
        float shows = .04 + .96 * pow(1. - max(dot(N, V), 0.), 4.);
        vec3 c = mix(vec3(.020, .062, .078), vec3(.008, .026, .20), dye) * (.9 + .35 * whirl);
        c += (vec3(1., .92, .78) * smoothstep(.965, .998, dot(R, normalize(vec3(-.40, .78, .48)))) * .55 + vec3(.5, .66, .9) * smoothstep(.94, .99, dot(R, normalize(vec3(.95, .2, .26)))) * .4) * (1. - .6 * dye);
        c += vec3(.20, .24, .27) * shows;
        gl_FragColor = vec4(pow(c / (1. + max(c.r, max(c.g, c.b)) * .22), vec3(1. / 2.2)), edge * mix(.46 + .40 * shows, .86, dye));
      }`,
  }));
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return {
    mesh,
    set({ x, y, z, wide: scale, stir, dye, shown, turning = 0 }: Look, dt: number) {
      mesh.visible = shown > 0;
      mesh.position.set(x, y, z);
      mesh.scale.set(scale, 1, 1);
      uniforms.time.value = (uniforms.time.value + dt) % 1000;
      uniforms.stir.value = stir;
      uniforms.dye.value = dye;
      uniforms.turning.value = turning;
    },
  };
}

/** Water that falls from a mouth to the glass: a stream, a drop on its way, and the bead that gathers for the next. */
export function makeFall({ from: [x, y, z], wide }: { from: Point; wide: number }) {
  const uniforms = { time: { value: 0 }, much: { value: 0 } };
  const wet = (vertex: string, fragment: string) => new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float time, much; varying vec3 vNormal, vEye; varying float vDown; void main() { vec3 p = position; ${vertex} vec4 seen = modelViewMatrix * vec4(p, 1.); vNormal = normalMatrix * normal; vEye = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: /* glsl */ `
      uniform float time, much; varying vec3 vNormal, vEye; varying float vDown;
      void main() {
        vec3 N = normalize(vNormal), V = normalize(vEye); ${fragment}
        float rim = pow(1. - abs(dot(N, V)), 1.8); vec3 R = reflect(-V, N);
        vec3 c = vec3(.030, .085, .105) + vec3(.34, .48, .54) * rim;
        c += vec3(1., .93, .80) * smoothstep(.72, .96, dot(R, normalize(vec3(-.55, .55, .60)))) * 1.5 + vec3(.5, .68, .95) * smoothstep(.80, .97, dot(R, normalize(vec3(.92, .15, .3)))) * .9;
        gl_FragColor = vec4(pow(c / (1. + max(c.r, max(c.g, c.b)) * .22), vec3(1. / 2.2)), min(1., .34 + .66 * rim + max(c.r, c.b) * .4) * a);
      }`,
  });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 26, 48, true).translate(0, -0.5, 0), wet(
    // It is pulled thinner as it falls faster, and it is never quite smooth.
    'vDown = -p.y; float r = mix(1., .60, sqrt(vDown)) * (1. + .07 * sin(vDown * 26. - time * 21.) + .05 * sin(vDown * 61. - time * 34.)); p.xz *= r;',
    'float a = smoothstep(0., .05, much) * .92;',
  ));
  stream.position.set(x, y, z);
  const drop = turned([[0, 1.5], [0.12, 1.2], [0.36, 0.72], [0.72, 0.22], [0.96, -0.24], [0.98, -0.6], [0.7, -0.98], [0.3, -1.14], [0, -1.17]], [0, 0, 0], [0, 1, 0], 22);
  const beadOf = () => new THREE.Mesh(drop, wet('vDown = 0.;', 'float a = .95;'));
  const [falling, bead] = [beadOf(), beadOf()];
  const things = [stream, falling, bead];
  things.forEach((thing) => { thing.frustumCulled = false; thing.renderOrder = 3; });
  const DROP = 0.0135;
  return {
    things,
    set({ stream: much, drop: at, bead: grown }: { stream: number; drop: number | null; bead: number }, dt: number) {
      uniforms.time.value = (uniforms.time.value + dt) % 1000;
      uniforms.much.value = much;
      stream.visible = much > 0.01;
      stream.scale.set(wide * (0.35 + 0.65 * much), y, wide * (0.35 + 0.65 * much));
      falling.visible = at !== null;
      falling.position.set(x, at ?? 0, z);
      falling.scale.setScalar(DROP);
      bead.visible = grown > 0.02;
      bead.position.set(x, y - 0.012 - 0.012 * grown, z);
      bead.scale.setScalar(DROP * Math.sqrt(grown));
    },
  };
}

/** Soap laid on some joints. Where gas gets out, its bubbles swell and burst; where none does, it only sits there. */
export function makeFoam(joints: readonly Point[], each: number) {
  const uniforms = { time: { value: 0 } };
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 14), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vNormal, vEye; varying float vOwn; void main() { vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.); vNormal = normalMatrix * mat3(instanceMatrix) * normal; vEye = -seen.xyz; vOwn = float(gl_InstanceID); gl_Position = projectionMatrix * seen; }',
    fragmentShader: /* glsl */ `
      uniform float time; varying vec3 vNormal, vEye; varying float vOwn;
      void main() {
        vec3 N = normalize(vNormal), V = normalize(vEye), R = reflect(-V, N);
        float rim = pow(1. - max(dot(N, V), 0.), 2.2);
        /* A film so thin that it shows colours, faintly. */
        vec3 film = .5 + .5 * cos(6.2831853 * (rim * 1.4 + N.y * .5 + vOwn * .13 + time * .05 + vec3(0., .33, .67)));
        vec3 c = mix(vec3(.62, .66, .70), film, .26) * rim * 1.05 + vec3(.05, .055, .06);
        c += vec3(1., .95, .84) * smoothstep(.86, .97, dot(R, normalize(vec3(-.45, .72, .52)))) * 1.7;
        gl_FragColor = vec4(pow(c / (1. + max(c.r, max(c.g, c.b)) * .22), vec3(1. / 2.2)), min(1., .16 + rim * .85 + c.r * .35));
      }`,
  }), joints.length * each);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  const [matrix, at, size, straight] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];
  /** The same numbers every time, so that the foam does not jump about. */
  const chance = (i: number, of: number) => { const value = Math.sin(i * 12.9898 + of * 78.233) * 43758.5453; return value - Math.floor(value); };
  let time = 0;
  return {
    mesh,
    set({ much, leak, at: joint }: { much: number; leak: number; at: number }, dt: number) {
      time += dt;
      uniforms.time.value = time % 1000;
      mesh.visible = much > 0.02;
      if (!mesh.visible) return;
      joints.forEach(([x, y, z], j) => Array.from({ length: each }, (_, i) => i).forEach((i) => {
        const [a, b, c, d] = [chance(i, j + 1), chance(i, j + 7), chance(i, j + 13), chance(i, j + 19)];
        const swells = j === joint && i % 3 === 0 ? leak : 0;
        const life = (time * (0.5 + 0.4 * d) + d * 5) % 1;
        const around = a * Math.PI * 2;
        const far = (j === 0 ? 0.05 : 0.02) + 0.008 * b;
        const grown = 0.0052 + 0.006 * c + swells * (0.03 * Math.sqrt(life));
        // Around the first joint it lies in a ring; on the second, around the hose.
        at.set(j === 0 ? x + Math.cos(around) * (far + grown * 0.5) : x + (b - 0.5) * 0.036, j === 0 ? y - 0.02 + b * 0.026 + grown * 0.3 * swells : y + Math.sin(around) * far, j === 0 ? z + Math.sin(around) * (far + grown * 0.5) : z + Math.cos(around) * far);
        mesh.setMatrixAt(j * each + i, matrix.compose(at, straight, size.setScalar(grown * much * (swells > 0.5 && life > 0.96 ? 0 : 1))));
      }));
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
