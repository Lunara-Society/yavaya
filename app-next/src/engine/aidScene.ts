import * as THREE from 'three';
import { BABY, SCRIPTS, type Act, type Moment } from './aidActs.ts';
import { makeProps } from './aidProps.ts';
import { damp, type Gl, type Scene3D } from './kit.ts';
import type { Turnable } from './orbit.ts';
import { ground } from './parts.ts';
import { makePerson } from './people.ts';
import { mix, type Stance } from './pose.ts';
import { airAt, BEAT_S, beatAt, type Beat } from './rhythm.ts';
import { makeTable } from './table.ts';

/** "Primeros auxilios": two people of glass show what to do with the hands, over and over, for as long as it is needed. */
export type AidScene = Scene3D & Turnable & {
  /** Goes to what is done now. */
  show: (act: Act) => void;
  /**
   * What the hands on a chest keep time with: a sound that is playing, whose seconds `at` tells; the finger of somebody who
   * is practising (`push`); or, with null, a beat of their own.
   */
  keep: (time: Clock | 'finger' | null) => void;
  /** The finger pushed once. */
  push: () => void;
};
export type Clock = { at: () => number; /** 30 pushes and 2 breaths, or only pushes. */ breaths: boolean };

const CHANGE_S = 0.9;
const CLOSER = 3.2;
const FADES = 4;
/** How long a push by hand takes, down and up. */
const FINGER_S = 0.46;
/** Without a sound, a breath every so often. */
const BREATHES_S = 3.2;
/** Who gives the air, in the same room as who pushes. */
const BREATHING: Partial<Record<Act, Act>> = { press: 'breathe', babyPress: 'babyBreathe' };

export function createAidScene(gl: Gl, width: number, height: number): AidScene {
  const view = makeTable(gl, width, height, { fov: 26, far: 4, high: 0, turn: 0.4, tilt: 0.28, lowest: 0.04, highest: 1.1 });
  const room = new THREE.Group();
  view.table.add(room);
  const [adult, baby, helper] = [makePerson(), makePerson({ build: BABY }), makePerson({ gold: true, order: 2 })];
  const props = makeProps(room);
  const water = { wet: { value: 0 }, time: { value: 0 } };
  // Rings go out from whoever is in the water, and the light runs along them.
  const floor = ground(2.6, `
    vec2 w = p - vec2(.78, -.05);
    float far = length(w);
    float rings = sin(far * 26. - time * 4.2) * exp(-far * 1.5) + .5 * noise(p * 5. + vec2(time * .5, 0.)) - .25;
    c = mix(c, vec3(.012, .034, .050) + vec3(.10, .26, .34) * smoothstep(.12, .75, rings) * .55, wet);`, water, 'uniform float wet, time;');
  room.add(floor, adult.mesh, baby.mesh, helper.mesh);
  /** How much of each is there: they come out of the dark and go back to it. */
  const there = { adult: 0, baby: 0, helper: 0 };
  /** What was asked for, and what is done now: between pushes, somebody gives the air. */
  let asked: Act = 'check';
  let act: Act | null = null;
  let since = 0;
  let time: Clock | 'finger' | null = null;
  let pushed = FINGER_S;
  let before: Moment | null = null;
  let last: Moment | null = null;
  const spot = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const turnTo = (next: Act) => {
    if (next === act) return;
    const { lights, baby: small, wet, expecting } = SCRIPTS[next];
    // Nobody grows up between two steps: the other one comes instead.
    before = small === SCRIPTS[act ?? next].baby ? last : null;
    act = next;
    since = 0;
    (small ? baby : adult).light(lights ?? []);
    adult.wade(wet ?? false);
    adult.expecting(expecting ? 1 : 0);
  };
  const beatNow = (): Beat | null => {
    if (time === 'finger') return { kind: 'push', count: 0, phase: Math.min(1, pushed / FINGER_S) };
    return time ? beatAt(time.at(), time.breaths) : null;
  };
  const now = (beat: Beat | null): Moment => {
    const own = { phase: (since / BEAT_S) % 1, air: airAt(since % BREATHES_S) };
    const next = SCRIPTS[act ?? 'check'].play(since, beat ? (beat.kind === 'push' ? beat.phase : 0) : own.phase, beat ? (beat.kind === 'breathe' ? beat.air : 0) : own.air);
    if (!before || since >= CHANGE_S) return next;
    const t = since / CHANGE_S;
    const part = t * t * (3 - 2 * t);
    const between = (a: Stance | undefined, b: Stance | undefined) => (a && b ? mix(a, b, part) : b ?? a);
    return { ...next, patient: between(before.patient, next.patient), helper: between(before.helper, next.helper), press: (next.press ?? 0) * part };
  };
  return {
    drag: view.orbit.drag,
    release: view.orbit.release,
    show(next) {
      asked = next;
      const { at, turn, tilt, far } = SCRIPTS[next].view;
      if (act !== next) { view.orbit.aim(turn, tilt); view.look({ far }); }
      turnTo(next);
      goal.set(-at[0], -at[1], -at[2]);
      if (!last) spot.copy(goal);
    },
    keep(next) { time = next; pushed = FINGER_S; if (!next) turnTo(asked); },
    push() { pushed = 0; },
    frame(dt) {
      since += dt;
      pushed += dt;
      const beat = beatNow();
      if (beat) turnTo(beat.kind === 'breathe' ? BREATHING[asked] ?? asked : asked);
      last = now(beat);
      const { baby: small = false, alone, nobody } = SCRIPTS[act ?? 'check'];
      const patient = small ? baby : adult;
      if (last.patient) patient.take(last.patient);
      if (last.child) baby.take(last.child);
      patient.press(last.press ?? 0);
      patient.droop(last.droop ?? 0);
      if (last.helper) helper.take(last.helper);
      props.place(last.props ?? []);
      there.adult = damp(there.adult, small || nobody ? 0 : 1, FADES, dt);
      there.baby = damp(there.baby, small || last.child ? 1 : 0, FADES, dt);
      there.helper = damp(there.helper, alone || nobody ? 0 : 1, FADES, dt);
      [adult, baby, helper].forEach((person, i) => { person.show([there.adult, there.baby, there.helper][i]!); person.step(dt); });
      props.step(dt);
      water.wet.value = damp(water.wet.value, SCRIPTS[act ?? 'check'].wet ? 1 : 0, FADES, dt);
      water.time.value += dt;
      spot.set(damp(spot.x, goal.x, CLOSER, dt), damp(spot.y, goal.y, CLOSER, dt), damp(spot.z, goal.z, CLOSER, dt));
      room.position.copy(spot);
      view.draw(dt);
    },
    resize: view.resize,
    dispose() { [adult, baby, helper].forEach((person) => person.dispose()); view.dispose(); },
  };
}
