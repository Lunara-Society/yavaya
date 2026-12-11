/* eslint-disable ts-patterns/no-param-reassign -- Reanimated's SharedValue.modify hands the one world object to a worklet that changes it in place: no copy, no garbage, sixty times a second */
import { Blur, Canvas, ColorShader, Fill, Group, ImageShader, Paint, Rect, Shader, Vertices, useImage, type SkImage } from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dayLight, skyAt, skyHourNow, type Sky } from './world/daylight';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, runOnJS, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { FX } from '../render/effects';
import { rgb01 } from '../design/tokens';
import { cue } from '../motion/cues';
import { useQuality } from '../performance/Quality';
import { useTilt } from '../render/useTilt';
import { useToast } from '../render/SpatialToast';
import { B, BODY, M, MAT, MODE_CODE, PHYS, PLATE, comeBack, frontNow, frontOf, makeWorld, phaseFor, pickAt, poseOf, stageOf, step, type Mode, type Stage, type World } from './gravity';
import { PORTALS, type Portal } from './portals';
import { GLOBE_MAP, PORTAL_ART, ROXI_ART, STUDIO_ART, STUDIO_SOFT } from './art';
import { introFrame } from './intro';
import { introClock, markStageSettled } from './introClock';
import { GOLD, LABEL_SHADOW, NX } from './theme';
import type { WorldApi } from './NexusWorld';
import { SNAP_BODY, SNAP_MAT, type Snap } from './world/snap';
import { aborted, isProven, mayStart, prove, reasonOf, settled, starting } from './world/guard';
import { BLANK_REASON } from './world/watch';
import { loadSafely } from '../diagnostics/safeRequire';
import type { Phase } from './choreo';
import { useSceneRole } from '../motion/sceneRole';
import { LOOK_TABLE, floorId, stateId, studioNow } from './studio';
import { importance, measure, placeLabels, type LabelBox } from './labels';
import { CALM_MIND, INDICES as ROXI_INDICES, PHOTO, TEX as ROXI_TEX, deform, poseAt, type Mind } from './roxiPuppet';
import { onGuardian } from './guardianMotion';
import type { Rect as ScreenRect } from '../navigation/Navigator';
import { listenForVisits, useArrangement } from '../civilizations/useArrangement';
import { emitCiv, takeSummon, type RoxiAct } from '../civilizations/events';
import { REST_BEHAVIOR, behave, mindOf, type Act, type Behavior } from '../roxi/behavior';
import { examineOf } from './world/living';
import type { CivilizationId } from '../civilizations/registry';
import { playWorld, quietWorld } from '../audio/engine';
import { shouldHear } from '../audio/mix';
import { WORLD_SOUNDS } from '../audio/worlds';

const N = PORTALS.length;
const ACCENTS = PORTALS.map((p) => rgb01(p.accent));
const GOLD_RGB = rgb01(GOLD.mid);
const HALF = 0.5;
/** Smallest portal rectangle the district may grow from, in points. */
const MIN_ORIGIN = 8;
const BOX = { x: -PLATE.w * HALF, y: -PLATE.h * HALF, width: PLATE.w, height: PLATE.h };
const MS = 1000;
const FPS = 60;
const FRAME_S = 1 / FPS;
/** A swipe of this many px turns the loop by one portal. */
const SPAN = PHYS.dragSlot * N;
/** Seconds a touch ripple lives. */
const RIPPLE_S = 1.4;
/** The globe turns gently around Central America. */
const GLOBE_HOME = -1.62;
const GLOBE_SWAY = 0.55;
const GLOBE_RATE = 0.12;
/** Her breath and lean, in scale and radians. */
/** Roxi steps back when the room shows the globe or the grid. */
/* eslint-disable ts-patterns/no-magic-numbers -- data tables: how each mode places Roxi and the stage's fixed measures */
const ROXI_RECEDE: Record<Mode, { a: number; s: number; dx: number }> = {
  nexus: { a: 1, s: 1, dx: 0 },
  atlas: { a: 0.5, s: 0.9, dx: -0.22 },
  directo: { a: 0.28, s: 0.96, dx: 0 },
};
const K = {
  recedeMs: 700,
  atlasMs: 800,
  minScale: 0.2,
  panX: [-12, 12] as [number, number],
  panFailY: [-16, 16] as [number, number],
  /** Her touch target: head and shoulders. */
  roxiHitW: 0.2,
  roxiHitH: 0.36,
  shown: 0.01,
  labelFade: 1.4,
  labelFloor: 0.2,
  /** Depth (cos of the ring angle) where a name starts to recede behind Roxi. */
  labelBack: 0.3,
  /** A tap this soon after a swipe is the swipe's own finger lifting, not a choice. */
  tapAfterDragMs: 450,
  tapSlop: 10,
  parallax: 0.8,
  entryBoost: 1.3,
  globeAtlas: 1.95,
} as const;
/* eslint-enable ts-patterns/no-magic-numbers */
/** Coming back to the home, it is already whole: no rebuilding from nothing (owner's review of the 0.8.0 video, AX-D062). */
const ENTRY_RESUME = 1;
/** The focus pull: how soft the room behind falls at most, and how fast it eases (per second). */
const PULL_MAX = 0.8;
const PULL_EASE = 2.2;
/**
 * The camera breathes (AX-D084): after a few quiet seconds with a world in front, the whole room
 * moves in a little, slowly, like a film shot; any touch brings it back at once.
 */
const BREATHE = { after: 6, scale: 0.04, slow: 0.12, back: 3 } as const;
/** The camera's drift with the ring (AX-D083): ring speed to drift, the most it swings, and how fast it follows. */
const DRIFT = { gain: 0.9, max: 1, ease: 3 } as const;
/** How long the closed 3D view rests before the one retry opens a fresh one (AX-D070). */
const RETRY_AFTER_MS = 400;
/** The longest step the stage takes in one frame (seconds). */
const MAX_STEP_S = 0.1;
/** The ticks as worlds pass the front never come faster than this, so a hard flick feels like a purr, not a buzz. */
const PASS_MIN_MS = 70;
/** The same world coming back to the front within this long does not play its sound again. */
const HEAR_AGAIN_MS = 8000;
const RIM_ROXI = 0.85;
/** Material numbers the 3D room reads per portal, in its order: active, materialize, open, pointy. */
const SNAP_MATS = [M.active, M.materialize, M.open, M.pointy];
/** checking: reading the safety net; paused: the last start on this version crashed the app, so the 2D stage stays until the next version. */
type Gl = 'checking' | 'trying' | 'ready' | 'failed' | 'paused';
type WorldView = typeof import('./NexusWorld')['NexusWorld'];
let worldView: WorldView | null = null;
/** Why the 3D room's code failed to load in this session, if it did: it is not tried again until the next launch. */
let worldFault: Error | null = null;
/** The member has been told, once this session, that the home is showing without 3D. */
let faultShown = false;
/** The room failed once since the app opened: the home stays 2D until the app is reopened, instead of switching back and forth on every visit. */
let failedThisRun = false;
/**
 * The 3D room's code (three.js, react-three-fiber, expo-gl) loads only when it is about to draw.
 * loadSafely turns a fault while it first runs into an ordinary error (Metro would otherwise
 * close the app, AX-D054), so the caller falls back to the 2D stage.
 */
function loadWorld(): WorldView {
  if (worldFault) throw worldFault;
  if (!worldView) {
    try {
      worldView = loadSafely(() => require('./NexusWorld') as typeof import('./NexusWorld')).NexusWorld;
    } catch (e) {
      worldFault = e instanceof Error ? e : new Error(String(e));
      throw worldFault;
    }
  }
  return worldView;
}
const ENERGY_S = 2;

/** What the home remembers between visits: the loop's turn and its focus. */
const memory = { phase: Number.NaN, focus: -1, seen: false };

export type StageApi = { focus: (id: string) => void };

/**
 * The Nexus home's living stage (AX-04R): one GPU canvas holds the room, the
 * globe, Roxi and the sixteen portals, all moved by the Obsidian Gravity
 * engine on the UI thread. Above it, invisible touch targets with real
 * labels follow each portal, so every portal is a named button for screen
 * readers and fingers alike.
 */
export function NexusStage({ mode, top, bottom, width, height, onOpen, onFocus, onRoxi, onGlobe, onInside }: {
  mode: Mode; top: number; bottom: number; width: number; height: number;
  onOpen: (p: Portal, origin: ScreenRect | undefined) => void; onFocus: (p: Portal) => void; onRoxi: () => void; onGlobe: () => void;
  /** Told when the member starts or stops looking inside a world, so the home can clear the space below. */
  onInside?: (on: boolean) => void;
}) {
  const { reducedMotion } = useQuality();
  const still = reducedMotion;
  const st = useMemo(() => stageOf(width, height, top, bottom), [width, height, top, bottom]);
  const stage = useSharedValue<Stage>(st);
  const world = useSharedValue<World>(fresh(st));
  const dragFrom = useSharedValue(0);
  const recede = useSharedValue(ROXI_RECEDE[mode]);
  const atlas = useSharedValue(mode === 'atlas' ? 1 : 0);
  /** The living studio's eased look (Omnis 04), and each name's eased visibility (Omnis 06). */
  const studio = useSharedValue({ light: 1, seams: 1, floor: 0, kind: floorId('rings'), motes: 1, inactive: 0 });
  // Day and night (AX-D068): the studio walls follow the phone's clock, read once a minute.
  const dayRoom = useSharedValue(dayLight(skyHourNow()).room);
  // The window's sky (AX-D078), read with the clock like the walls.
  const sky = useSharedValue(skyAt(skyHourNow()));
  const greeted = useSharedValue(false);
  // Look inside (AX-D069): the world the camera has glided into, or -1.
  const [inside, setInside] = useState(-1);
  const insideRef = useRef(-1);
  /** Whether a tap looks inside a world first (Nexus, the 3D room drawing, motion allowed); read by tap and arrival. */
  const lookRef = useRef(false);
  useEffect(() => {
    insideRef.current = inside;
    onInside?.(inside >= 0);
  }, [inside, onInside]);
  useEffect(() => {
    const id = setInterval(() => {
      dayRoom.value = dayLight(skyHourNow()).room;
      sky.value = skyAt(skyHourNow());
    }, DAY_READ_MS);
    return () => clearInterval(id);
  }, [dayRoom, sky]);
  const labelVis = useSharedValue<number[]>(PORTALS.map(() => 1));
  /** What moves Roxi (roxiPuppet.ts): where her attention is, how engaged she is, when she last nodded. */
  const mind = useSharedValue<Mind>({ ...CALM_MIND });
  /** Her behaviour (roxi/behavior.ts): one state machine that turns what happens into how she moves. */
  const behavior = useSharedValue<Behavior>({ ...REST_BEHAVIOR });
  /** The world in front of her and since when (room clock), for her examination of it. */
  const facing = useSharedValue({ idx: -1, at: 0 });
  // A success anywhere in the app (the same signal that makes the Guardian beat): she nods.
  useEffect(() => onGuardian((e) => {
    if (e !== 'confirm') return;
    behavior.modify((b) => {
      'worklet';
      b.nodAt = world.value.t;
      return b;
    });
  }), [mind, world]);
  const [focus, setFocus] = useState(memory.focus);
  const pending = useRef(-1);
  /** A world Roxi was asked for on her own screen: it opens when it arrives, never just looked into. */
  const summoned = useRef(-1);
  const lastDrag = useRef(0);
  const dragStarted = useCallback(() => {
    lastDrag.current = Date.now();
    setInside(-1);
    pending.current = -1;
    summoned.current = -1;
    setFocus(-1);
  }, []);
  const dragEnded = useCallback(() => {
    lastDrag.current = Date.now();
    setInside(-1);
  }, []);
  const [gl, setGl] = useState<Gl>('checking');
  // Looking inside needs Nexus and the 3D room on screen; leaving Nexus (Atlas, Directo), or the room stopping, comes back out.
  useEffect(() => {
    lookRef.current = mode === 'nexus' && gl === 'ready' && !still;
    if (!lookRef.current) setInside(-1);
  }, [mode, gl, still]);
  const role = useSceneRole();
  const onScreen = role === 'current';
  // A world's own sound plays only in Nexus with the home on screen; leaving either fades it (AX-D073).
  const hearRef = useRef(false);
  const heard = useRef<{ id: string; at: number } | null>(null);
  useEffect(() => {
    hearRef.current = mode === 'nexus' && onScreen;
    if (!hearRef.current) quietWorld();
  }, [mode, onScreen]);
  // A tick under the finger as each world passes the front, never faster than PASS_MIN_MS.
  const passed = useSharedValue(-1);
  const lastPass = useRef(0);
  const passTick = useCallback(() => {
    const now = Date.now();
    if (now - lastPass.current < PASS_MIN_MS) return;
    lastPass.current = now;
    cue('pass');
  }, []);
  /** Seen at all (on screen, leaving, or peeked at): the stage moves and the room draws; resting hidden, both pause. */
  const shown = role !== 'kept';
  const [World, setWorld] = useState<WorldView | null>(null);
  const live = useRef(false);
  const [proven, setProven] = useState(false);
  const toast = useToast();
  const glOn = useSharedValue(0);
  const tilt = useTilt(!still);
  const [choosing, setChoosing] = useState(false);
  const snapRef = useRef<Snap | null>(null);
  const apiRef = useRef<WorldApi | null>(null);
  const roxi = useImage(ROXI_ART);
  const studioArt = useImage(STUDIO_ART);
  const studioSoft = useImage(STUDIO_SOFT);
  // The focus pull (AX-D079): the room behind falls soft while a world stands settled in front.
  const pull = useSharedValue(0);
  const drift = useSharedValue(0);
  const breathe = useSharedValue(0);
  const lastPhase = useSharedValue(0);
  const globe = useImage(GLOBE_MAP);
  const plates = usePlates();
  const { arrangement, first: firstArrangement } = useArrangement(onScreen);
  const activity = useSharedValue<number[]>(PORTALS.map(() => 0));

  useEffect(() => {
    stage.value = st;
  }, [st, stage]);

  const glReady = useCallback(() => setGl('ready'), []);
  // One more try on an empty room (AX-D070): the view is closed first, and a fresh one opens a moment
  // later, never two at once (AX-D058). A second empty room leaves the 2D stage for the rest of the run.
  const [attempt, setAttempt] = useState(0);
  const retried = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
  }, []);
  const glFailed = useCallback((reason: string) => {
    glOn.value = 0;
    live.current = false;
    void settled(false, reason);
    if (reason === BLANK_REASON && !retried.current) {
      retried.current = true;
      setGl('checking');
      retryTimer.current = setTimeout(() => {
        started.current = false;
        setAttempt((a) => a + 1);
      }, RETRY_AFTER_MS);
      return;
    }
    setGl('failed');
    failedThisRun = true;
    if (faultShown) return;
    faultShown = true;
    toast({ title: 'Inicio sin 3D', body: `La sala 3D no pudo abrirse y el inicio sigue en 2D. Motivo: ${reason}`, tone: 'info' });
  }, [glOn, toast]);
  const glDrawn = useCallback(() => {
    live.current = false;
    void settled(true);
    markStageSettled();
  }, []);
  // A run that stays in 2D is settled too: the film need not wait for a room that will not come.
  useEffect(() => {
    if (gl === 'failed' || gl === 'paused') markStageSettled();
  }, [gl]);
  const glProven = useCallback(() => {
    if (proven) return;
    setProven(true);
    void prove();
  }, [proven]);
  /** Remember the start before drawing, then load and draw the room; any fault on the way leaves the 2D stage. */
  const startWorld = useCallback(async (alive: () => boolean) => {
    await starting();
    if (!alive()) {
      void aborted();
      return;
    }
    try {
      const view = loadWorld();
      live.current = true;
      glOn.value = 1;
      setWorld(() => view);
      setGl('trying');
    } catch (e) {
      glFailed(reasonOf(e));
    }
  }, [glOn, glFailed]);
  // The home is kept for the whole run (AX-D071): its room starts the first time the home is on screen
  // and stays; leaving the home only pauses it. Only one 3D view is ever opened, except the one retry.
  const started = useRef(false);
  const mounted = useRef(true);
  useEffect(() => () => {
    mounted.current = false;
    if (live.current) void aborted();
  }, []);
  useEffect(() => {
    if (!onScreen || started.current) return;
    if (failedThisRun) {
      setGl('failed');
      return;
    }
    started.current = true;
    void (async () => {
      const [ok, known] = await Promise.all([mayStart(), isProven()]);
      if (!mounted.current) return;
      setProven(known);
      if (ok) {
        await startWorld(() => mounted.current);
        return;
      }
      setGl('paused');
      toast({ title: 'Sala 3D en pausa', body: 'Se cerró al abrirse la última vez. Mientras la revisamos, el inicio se muestra sin 3D.', tone: 'info' });
    })();
  }, [startWorld, toast, onScreen, attempt]);
  const pushSnap = useCallback((t: number, mode: number, focus: number, entry: number, bodies: number[], mats: number[], r: { a: number; s: number; dx: number }, lean: { x: number; y: number }, attention: Mind, touchedAt: number) => {
    snapRef.current = {
      t, mode, focus, entry, bodies, mats, clear: st.clear, tilt: lean, mind: attention, touchedAt, activity: activity.value,
      roxi: { x: st.roxiX, floorY: st.floorY, h: st.roxiH, a: r.a, s: r.s, dx: r.dx }, act: behavior.value.act, inside: insideRef.current,
    };
  }, [st, behavior]);
  const touch3d = useCallback((x: number, y: number) => {
    apiRef.current?.touchAt(x, y);
  }, []);
  const stopChoosing = useCallback(() => {
    apiRef.current?.stop();
  }, []);

  /** Where portal i sits on the screen now: the district grows out of this rectangle. */
  // Android refuses a view scale that is not a number, so a rectangle that is not finite and visible is not used (AX-D056).
  const originOf = useCallback((i: number): ScreenRect | undefined => {
    const b = world.value.bodies;
    const o = i * BODY;
    const s = Math.max(b[o + B.s], 0) * st.unit;
    const r = { x: b[o + B.x] - PLATE.w * s * HALF, y: b[o + B.y] - PLATE.h * s * HALF, width: PLATE.w * s, height: PLATE.h * s };
    const sane = [r.x, r.y, r.width, r.height].every(Number.isFinite) && r.width >= MIN_ORIGIN && r.height >= MIN_ORIGIN;
    return sane ? r : undefined;
  }, [world, st]);

  // Chapter 17: the route opens on the tap itself. The room's choreography (the
  // 3D look-and-reconstruct, or the flat plate opening) is only the picture and
  // plays out behind the arriving district; nothing waits for it to finish.
  const open = useCallback((i: number) => {
    const origin = originOf(i);
    // The home leaves the screen in this same frame (the scene host mounts a fresh copy to fade out),
    // so the 3D room is not asked to play a choreography it would be torn down in the middle of.
    world.modify((w) => {
      'worklet';
      w.opening = i;
      w.openAt = w.t;
      return w;
    });
    emitCiv({ type: 'open', id: PORTALS[i].id as CivilizationId, by: 'member' });
    onOpen(PORTALS[i], origin);
  }, [onOpen, world, originOf]);

  // The choreography reports its stages: the room dims as the district reconstructs. The route has already opened.
  const onPhase = useCallback((p: Phase, i: number) => {
    if (p === 'reconstruct') {
      world.modify((w) => {
        'worklet';
        w.opening = i;
        w.openAt = w.t;
        return w;
      });
    }
    if (p === 'idle') setChoosing(false);
  }, [world]);

  /** Her acts reach the event line, so the rest of the app can respond to what she does. */
  const roxiActed = useCallback((act: RoxiAct, i: number) => {
    emitCiv({ type: 'roxi', act, id: i >= 0 ? (PORTALS[i].id as CivilizationId) : null });
  }, []);
  const arrived = useCallback((i: number) => {
    memory.focus = i;
    setFocus(i);
    emitCiv({ type: 'focus', id: PORTALS[i].id as CivilizationId, by: 'member' });
    onFocus(PORTALS[i]);
    const id = PORTALS[i].id as CivilizationId;
    const at = Date.now();
    if (hearRef.current && shouldHear(heard.current, id, at, HEAR_AGAIN_MS)) {
      heard.current = { id, at };
      playWorld(WORLD_SOUNDS[id]);
    }
    if (summoned.current === i) {
      summoned.current = -1;
      open(i);
      return;
    }
    if (pending.current === i) {
      pending.current = -1;
      // A world called forward from the back is looked into, like the one in front (AX-D070).
      if (lookRef.current) {
        setInside(i);
        return;
      }
      open(i);
    }
  }, [onFocus, open]);

  useEffect(() => {
    const code = MODE_CODE[mode];
    world.modify((w) => {
      'worklet';
      w.mode = code;
      return w;
    });
    recede.value = withTiming(ROXI_RECEDE[mode], { duration: K.recedeMs });
    atlas.value = withTiming(mode === 'atlas' ? 1 : 0, { duration: K.atlasMs });
  }, [mode, world, recede, atlas]);

  const ticker = useFrameCallback((frame) => {
    // After a pause (the home resting hidden) the first frame can be seconds long; the world steps one frame instead.
    const dt = Math.min((frame.timeSincePreviousFrame ?? MS * FRAME_S) / MS, MAX_STEP_S);
    world.modify((w) => {
      'worklet';
      // The intro film (AX-D079) holds the home and brings Roxi and the worlds in on its own clock.
      const film = introFrame(introClock.value.kind, introClock.value.s, introClock.value.skip);
      w.held = film.held ? 1 : 0;
      if (film.held) {
        w.entry = film.entry;
        w.rise = film.rise;
      }
      step(w, N, stage.value, dt, still);
      return w;
    });
    const w = world.value;
    const turning = w.mode === 0 && (w.dragging !== 0 || w.snapping === 1 || Math.abs(w.phaseVel) > PHYS.settleVel);
    const front = turning ? frontOf(N, w.phase) : -1;
    if (front >= 0 && passed.value >= 0 && front !== passed.value) runOnJS(passTick)();
    passed.value = front;
    const now = studioNow(w.mode, w.focus, w.t - w.lastTouch, false);
    const look = LOOK_TABLE[now.state];
    const ease = Math.min(1, dt * STUDIO_EASE);
    studio.modify((v) => {
      'worklet';
      v.light += (look[0] - v.light) * ease;
      v.seams += (look[1] - v.seams) * ease;
      v.motes += (look[3] - v.motes) * ease;
      v.inactive += ((now.state === INACTIVE ? 1 : 0) - v.inactive) * ease;
      // A projection fades out before the next one comes in; with nothing to show, the floor goes dark.
      if (now.floor !== FLOOR_NONE && now.floor !== v.kind) {
        v.floor = Math.max(0, v.floor - dt * FLOOR_SWAP);
        if (v.floor <= 0) v.kind = now.floor;
      } else {
        v.floor += ((now.floor === FLOOR_NONE ? 0 : look[2]) - v.floor) * ease;
      }
      return v;
    });
    const st0 = stage.value;
    const boxes: LabelBox[] = [];
    const depth: number[] = [];
    const skip: boolean[] = [];
    for (let i = 0; i < N; i += 1) {
      const o = i * BODY;
      const big = i === w.focus && w.mode === 0;
      const size = big ? NAME_BIG[i] : NAME_SMALL[i];
      const behind = Math.min(1, Math.max(0, (K.labelBack - w.bodies[o + B.z]) / (K.labelBack * 2)));
      const k = 1 - behind * BACK_SHRINK;
      boxes.push({ cx: labelLeft(w.bodies[o + B.x], st0.w) + NX.hitW * HALF, top: w.bodies[o + B.y] - LABEL_LIFT + NX.labelAt * w.bodies[o + B.s] * st0.unit, w: size.w * k, h: size.h * k });
      depth.push(w.bodies[o + B.z]);
      // Names only once the ring has stopped (AX-D079): while it turns, or with no world in front, the plates stay quiet.
      skip.push(w.bodies[o + B.a] < K.labelFloor || (i !== w.focus && (turning || w.focus < 0 || w.bodies[o + B.z] < NAMED_FROM)));
    }
    // Only the front world and its two nearest neighbours are named (AX-D083): faint names further
    // back crowded the edges of the ring on the phone ("BIENES" under "APRENDER").
    const nearest = depth.map((z, i) => ({ z, i })).filter((d) => d.i !== w.focus).sort((a, b) => b.z - a.z).slice(0, SIDE_NAMES).map((d) => d.i);
    const quiet = skip.map((sk, i) => sk || (i !== w.focus && !nearest.includes(i)));
    const shown = placeLabels(boxes, importance(w.mode === 0 ? w.focus : -1, depth), quiet);
    const lk = Math.min(1, dt * LABEL_EASE);
    const dim = studio.value.inactive * INACTIVE_LABEL_DIM;
    labelVis.modify((v) => {
      'worklet';
      for (let i = 0; i < N; i += 1) {
        const target = (shown[i] ? 1 : 0) * (i === w.focus ? 1 : 1 - dim);
        v[i] = (v[i] ?? 1) + (target - (v[i] ?? 1)) * lk;
      }
      return v;
    });
    const focusX = w.focus >= 0 && w.mode === 0 ? w.bodies[w.focus * BODY + B.x] : st0.roxiX;
    const lookTo = Math.max(-1, Math.min(1, (focusX - st0.roxiX) / (st0.w * LOOK_SPAN)));
    const engaged = w.mode === 0 && (Math.abs(w.phaseVel) > ENGAGE_SPIN || w.t - w.lastTouch < ENGAGE_TOUCH_S) ? 1 : 0;
    if (w.focus !== facing.value.idx) facing.value = { idx: w.focus, at: w.t };
    const examine = w.mode === 0 && w.focus >= 0 && w.opening < 0 ? examineOf(w.t, facing.value.at, w.lastTouch) : 0;
    // She nods once as the home finishes arriving, with the greeting (AX-D069).
    const hello = !greeted.value && w.entry >= 1 && w.rise >= 1 && w.held === 0;
    const settled = w.mode === 0 && w.focus >= 0 && !turning && w.opening < 0 ? 1 : 0;
    pull.value += (settled - pull.value) * Math.min(1, dt * PULL_EASE);
    // The camera swings a little with the ring and settles back as it stops (none with reduced motion).
    // Read from how far the ring actually moved this frame, so a finger dragging it counts as well as a fling.
    const moved = dt > 0 ? (w.phase - lastPhase.value) / dt : 0;
    lastPhase.value = w.phase;
    const swing = still || w.mode !== 0 ? 0 : Math.max(-DRIFT.max, Math.min(DRIFT.max, moved * DRIFT.gain));
    drift.value += (swing - drift.value) * Math.min(1, dt * DRIFT.ease);
    const resting = !still && w.mode === 0 && w.focus >= 0 && w.opening < 0 && w.entry >= 1 && w.t - w.lastTouch > BREATHE.after ? 1 : 0;
    breathe.value += (resting - breathe.value) * Math.min(1, dt * (resting ? BREATHE.slow : BREATHE.back));
    if (hello) greeted.value = true;
    const before = behavior.value;
    const next = behave(before, {
      t: w.t, dt, target: lookTo, attending: engaged === 1, examine,
      news: (w.news >= 0 && w.mode === 0) || hello, voice: 'none', emotion: 'calm', still,
    });
    behavior.value = next;
    mind.value = mindOf(next);
    if (next.act !== before.act && ACT_EVENT[next.act]) runOnJS(roxiActed)(ACT_EVENT[next.act] as RoxiAct, w.focus);
    if (w.news >= 0) runOnJS(arrived)(w.news);
    if (glOn.value === 1) {
      const bodies = Array.from({ length: N * SNAP_BODY }, (_, k) => w.bodies[Math.floor(k / SNAP_BODY) * BODY + (k % SNAP_BODY)]);
      const mats = Array.from({ length: N * SNAP_MAT }, (_, k) => w.mats[Math.floor(k / SNAP_MAT) * MAT + SNAP_MATS[k % SNAP_MAT]]);
      const m = mind.value;
      runOnJS(pushSnap)(w.t, w.mode, w.focus, w.entry, bodies, mats, recede.value, { x: tilt.value.x + drift.value, y: tilt.value.y }, { look: m.look, nodAt: m.nodAt, engage: m.engage }, w.lastTouch);
    }
  });
  // Resting hidden under another place, the home stops moving (AX-D071). It goes to rest already whole
  // (the world it opened back in its place, nothing looked into), so it comes back as it was left.
  useEffect(() => {
    ticker.setActive(shown);
    if (shown) return;
    setInside(-1);
    setChoosing(false);
    apiRef.current?.stop();
    world.modify((w) => {
      'worklet';
      comeBack(w, N, stage.value);
      return w;
    });
  }, [ticker, shown, world, stage]);

  useEffect(() => () => {
    memory.phase = world.value.phase;
    memory.seen = true;
  }, [world]);

  // Omnis II: emphasis follows this member's habits and the day's real activity; positions never move.
  // The first arrangement (from this phone's own usage) may turn a fresh wheel to the most relevant place.
  useEffect(() => {
    listenForVisits();
    if (!arrangement) return;
    const scale = [...arrangement.scale];
    activity.value = [...arrangement.activity];
    const turn = firstArrangement && !memory.seen && pending.current < 0;
    const lead = arrangement.lead;
    world.modify((w) => {
      'worklet';
      w.scale = scale;
      if (turn && w.lastTouch === 0 && w.dragging === 0 && w.focus !== lead) {
        w.focus = lead;
        w.snapping = 1;
        w.phaseVel = 0;
      }
      return w;
    });
  }, [arrangement, firstArrangement, world, activity]);

  // Roxi summons a world (Omnis II, "Roxi integration"): asked on her own screen, she turns it to
  // her hand here and it opens, the same path as a tap, so the room's choreography plays.
  useEffect(() => {
    if (!onScreen) return undefined;
    const id = takeSummon();
    const i = id ? PORTALS.findIndex((p) => p.id === id) : -1;
    if (i < 0) return undefined;
    const timer = setTimeout(() => {
      summoned.current = i;
      world.modify((w) => {
        'worklet';
        w.focus = i;
        w.snapping = 1;
        w.phaseVel = 0;
        return w;
      });
    }, SUMMON_AFTER_MS);
    return () => clearTimeout(timer);
  }, [onScreen, world]);

  const tap = useCallback((i: number) => {
    if (Date.now() - lastDrag.current < K.tapAfterDragMs) return;
    if (choosing) {
      stopChoosing();
      return;
    }
    cue('tap');
    // The world in front is also the one still rising to her hand while a swipe settles (AX-D070):
    // before, a tap in that moment counted as a tap on a world at the back and opened it on arrival.
    const front = frontNow(world.value, N);
    if (lookRef.current && front === i && insideRef.current !== i) {
      world.modify((w) => {
        'worklet';
        if (w.focus !== i) {
          w.focus = i;
          w.snapping = 1;
        }
        w.lastTouch = w.t;
        return w;
      });
      setInside(i);
      return;
    }
    if (mode !== 'nexus' || front === i) {
      setInside(-1);
      open(i);
      return;
    }
    setInside(-1);
    pending.current = i;
    world.modify((w) => {
      'worklet';
      w.focus = i;
      w.snapping = 1;
      w.phaseVel = 0;
      w.lastTouch = w.t;
      return w;
    });
  }, [mode, open, world, choosing, stopChoosing]);

  // Built once per mode: a gesture rebuilt mid-swipe (any re-render) would drop the finger's movement.
  const pan = useMemo(() => Gesture.Pan()
      .enabled(mode === 'nexus')
      .activeOffsetX(K.panX)
      .failOffsetY(K.panFailY)
      .onStart(() => {
        runOnJS(dragStarted)();
        runOnJS(stopChoosing)();
        world.modify((w) => {
          'worklet';
          w.dragging = 1;
          w.snapping = 0;
          w.phaseVel = 0;
          w.lastTouch = w.t;
          dragFrom.value = w.phase;
          return w;
        });
      })
      .onUpdate((e) => {
        world.modify((w) => {
          'worklet';
          w.phase = dragFrom.value + e.translationX / SPAN;
          w.lastTouch = w.t;
          return w;
        });
      })
      .onEnd((e) => {
        runOnJS(dragEnded)();
        world.modify((w) => {
          'worklet';
          w.dragging = 0;
          w.phaseVel = e.velocityX / SPAN;
          w.lastTouch = w.t;
          return w;
        });
      }), [mode, world, dragFrom, dragStarted, dragEnded, stopChoosing]);

  const tapAt = useCallback((x: number, y: number, hit: number) => {
    // Looking inside: the open button under her feet opens the world; any other tap off it comes back out.
    if (insideRef.current >= 0) {
      const by = st.floorY + INSIDE_GAP;
      if (Math.abs(x - st.w * HALF) < INSIDE_HIT_W * HALF && y > by && y < by + INSIDE_HIT_H) {
        const i = insideRef.current;
        setInside(-1);
        open(i);
        return;
      }
      if (hit !== insideRef.current) {
        setInside(-1);
        return;
      }
    }
    if (hit >= 0) {
      tap(hit);
      return;
    }
    // The globe is Atlas's door (its separate button is gone).
    const gx = st.w - NX.globeRight;
    const gy = top - NX.stageTop + NX.globeDown;
    if (mode !== 'atlas' && Math.hypot(x - gx, y - gy) < GLOBE_R * NX.globe * GLOBE_HIT) {
      onGlobe();
      return;
    }
    const inRoxi = Math.abs(x - st.roxiX) < st.roxiH * K.roxiHitW * HALF && y > st.floorY - st.roxiH && y < st.floorY - st.roxiH * (1 - K.roxiHitH);
    if (inRoxi && mode === 'nexus') onRoxi();
  }, [tap, st, mode, onRoxi, onGlobe, top, open]);

  // One detector for the whole room: a finger that moves turns the loop, one that lifts in place
  // touches the portal under it. Nested detectors would cancel each other's gestures.
  const touchRoom = useMemo(() => Gesture.Tap()
    .maxDistance(K.tapSlop)
    .onBegin((e) => {
      runOnJS(touch3d)(e.x, e.y);
      world.modify((w) => {
        'worklet';
        const i = pickAt(w, N, e.x, e.y, st.unit);
        if (i >= 0) {
          const s = Math.max(w.bodies[i * BODY + B.s], K.minScale) * st.unit;
          const m = i * MAT;
          w.mats[m + M.pressX] = (e.x - w.bodies[i * BODY + B.x]) / s;
          w.mats[m + M.pressY] = (e.y - w.bodies[i * BODY + B.y]) / s;
          w.mats[m + M.pressAt] = w.t;
        }
        w.lastTouch = w.t;
        return w;
      });
    })
    .onEnd((e, ok) => {
      if (ok) runOnJS(tapAt)(e.x, e.y, pickAt(world.value, N, e.x, e.y, st.unit));
    }), [world, st.unit, tapAt, touch3d]);
  const gesture = useMemo(() => Gesture.Race(pan, touchRoom), [pan, touchRoom]);

  const hasBackdrop = studioArt ? 1 : 0;
  const room = useDerivedValue(() => {
    const w = world.value;
    const film = introFrame(introClock.value.kind, introClock.value.s, introClock.value.skip);
    const f = w.focus >= 0 && w.mode === 0 ? w.focus : -1;
    return {
      hasBackdrop: hasBackdrop,
      focusPull: pull.value * PULL_MAX,
      drift: drift.value,
      introSky: film.sky,
      introRoom: film.room,
      size: [st.w, st.h],
      time: w.t,
      accent: f >= 0 ? ACCENTS[f] : GOLD_RGB,
      focus: f >= 0 ? 1 : 0,
      horizon: atlas.value,
      floorAt: [st.roxiX, st.floorY],
      energy: Math.max(0, 1 - (w.t - w.lastTouch) / ENERGY_S),
      light: studio.value.light * dayRoom.value,
      seams: studio.value.seams,
      floorAmt: studio.value.floor,
      floorKind: studio.value.kind,
      motes: studio.value.motes,
      skyTop: sky.value.top,
      skyLow: sky.value.low,
      skyGlow: sky.value.glow,
      skyGlowAmt: sky.value.glowAmt,
      skyLand: sky.value.land,
    };
  });
  // The targeting frame (Omnis, high technology with restraint): four corner brackets lock onto the district
  // in front of Roxi as it arrives, with a fine orbit turning around it. Nexus only, gone with the focus.
  // The gold corner brackets and the dashed circle around the world in front are gone (AX-D072, calm pass).

  /** Until the 3D room is drawing (or if it cannot), the stage shows its 2D portals and Roxi. */
  const flat = gl !== 'ready';
  const order = useMemo(() => PORTALS.map((_, i) => i).filter((i) => i !== focus).concat(focus >= 0 ? [focus] : []), [focus]);
  if (!FX.nexusStage || !FX.nexusPortal || !FX.nexusRoxi || !FX.nexusGlobe) return null;

  // The slow push-in (AX-D084): the room, Roxi and the worlds grow together toward her, a few per cent.
  const breathing = useAnimatedStyle(() => ({ transform: [{ scale: 1 + breathe.value * BREATHE.scale }] }));
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[StyleSheet.absoluteFill, breathing]}>
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <Fill>
            <Shader source={FX.nexusStage} uniforms={room}>
              {studioArt ? <ImageShader image={studioArt} fit="cover" rect={{ x: 0, y: 0, width: st.w, height: st.h }} /> : <ColorShader color="black" />}
              {(studioSoft ?? studioArt) ? <ImageShader image={(studioSoft ?? studioArt) as SkImage} fit="cover" rect={{ x: 0, y: 0, width: st.w, height: st.h }} /> : <ColorShader color="black" />}
            </Shader>
          </Fill>
          {flat ? PORTALS.map((p, i) => <Plate key={`b-${p.id}`} i={i} layer="back" world={world} image={plates[i]} unit={st.unit} width={st.w} />) : null}
          {roxi ? <Roxi image={roxi} world={world} st={st} recede={recede} mind={mind} still={still} shadow={sky} /> : null}
          {roxi ? <Roxi image={roxi} world={world} st={st} recede={recede} mind={mind} still={still} mirror /> : null}
          {roxi && flat ? <Roxi image={roxi} world={world} st={st} recede={recede} mind={mind} still={still} /> : null}
          {flat ? PORTALS.map((p, i) => <Plate key={`f-${p.id}`} i={i} layer="front" world={world} image={plates[i]} unit={st.unit} width={st.w} />) : null}
          {globe ? <Globe image={globe} world={world} st={st} atlas={atlas} top={top} /> : null}
        </Canvas>
        {World && (gl === 'trying' || gl === 'ready') ? <World snap={snapRef} apiRef={apiRef} onPhase={onPhase} onReady={glReady} onDrawn={glDrawn} onProven={glProven} onFail={glFailed} still={still} proven={proven} paused={!shown} /> : null}
        {mode === 'nexus' ? (
          <View
            pointerEvents="none"
            accessible
            accessibilityRole="button"
            accessibilityLabel="Roxi"
            accessibilityHint="Habla con Roxi"
            accessibilityActions={ACTIVATE}
            onAccessibilityAction={(e) => e.nativeEvent.actionName === 'activate' && onRoxi()}
            style={{ position: 'absolute', left: st.roxiX - st.roxiH * K.roxiHitW * HALF, width: st.roxiH * K.roxiHitW, top: st.floorY - st.roxiH, height: st.roxiH * K.roxiHitH }}
          />
        ) : null}
        {order.map((i) => (
          <Hit key={PORTALS[i].id} i={i} world={world} unit={st.unit} width={st.w} vis={labelVis} focused={i === focus && mode === 'nexus'} hidden={mode === 'atlas' || choosing || inside >= 0} onPress={tap} today={arrangement?.activity[i] ?? 0} />
        ))}
        {inside >= 0 ? (
          <Animated.View entering={FadeIn.duration(INSIDE_IN_MS).delay(INSIDE_DELAY_MS)} style={[styles.insideBar, { top: st.floorY + INSIDE_GAP }]} pointerEvents="none">
            <View
              accessible
              accessibilityRole="button"
              accessibilityLabel={`Abrir ${PORTALS[inside].name}`}
              accessibilityActions={[{ name: 'activate' }]}
              onAccessibilityAction={(e) => {
                if (e.nativeEvent.actionName !== 'activate') return;
                const i = inside;
                setInside(-1);
                open(i);
              }}
              style={styles.insideOpen}
            >
              <Text style={styles.insideOpenText}>Abrir {PORTALS[inside].name}</Text>
            </View>
            <Text style={[styles.insideHint, LABEL_SHADOW]}>Toca fuera para volver</Text>
          </Animated.View>
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}

function fresh(st: Stage): World {
  const w = makeWorld(N, st);
  if (memory.seen) {
    w.entry = ENTRY_RESUME;
    w.rise = ENTRY_RESUME;
    if (Number.isFinite(memory.phase)) w.phase = memory.phase;
    if (memory.focus >= 0) w.phase = phaseFor(memory.focus, N, w.phase);
    // Each plate starts where it belongs, built, not flying in from the centre.
    const pose = [0, 0, 0, 0, 0, 0];
    PORTALS.forEach((_, i) => {
      poseOf(0, i, N, w.phase, memory.focus, 0, 0, st, pose);
      const o = i * BODY;
      w.bodies[o + B.x] = pose[0];
      w.bodies[o + B.y] = pose[1];
      w.bodies[o + B.z] = pose[2];
      w.bodies[o + B.s] = pose[3];
      w.bodies[o + B.a] = pose[4];
    });
  }
  return w;
}

/** The sixteen portal scenes, loaded once. The list never changes length, so the hooks stay in order. */
function usePlates(): (SkImage | null)[] {
  return PORTALS.map((p) => useImage(PORTAL_ART[p.id])); // eslint-disable-line react-hooks/rules-of-hooks
}

/**
 * One portal plate on the GPU. It is drawn twice in the scene order, behind
 * Roxi and in front of her; each copy collapses to nothing when the plate is
 * on the other side of her, so depth is right without re-sorting the canvas.
 */
function Plate({ i, layer, world, image, unit, width }: { i: number; layer: 'back' | 'front'; world: SharedValue<World>; image: SkImage | null; unit: number; width: number }) {
  const transform = useDerivedValue(() => {
    const b = world.value.bodies;
    const o = i * BODY;
    const front = b[o + B.z] >= 0;
    const show = layer === 'front' ? front : !front;
    const s = show && b[o + B.a] > K.shown ? b[o + B.s] * unit : 0;
    return [{ translateX: b[o + B.x] }, { translateY: b[o + B.y] }, { scale: s }];
  });
  const opacity = useDerivedValue(() => Math.min(1, Math.max(0, world.value.bodies[i * BODY + B.a])));
  const uniforms = useDerivedValue(() => {
    const w = world.value;
    const m = i * MAT;
    const age = w.t - w.mats[m + M.pressAt];
    const pressed = w.mats[m + M.pressAt] > 0 && age < RIPPLE_S ? 1 : 0;
    return {
      time: w.t,
      accent: ACCENTS[i],
      parallax: [((w.bodies[i * BODY + B.x] - width * HALF) / width) * K.parallax, 0],
      active: w.mats[m + M.active],
      circuit: w.mats[m + M.circuit],
      materialize: w.mats[m + M.materialize],
      press: [w.mats[m + M.pressX], w.mats[m + M.pressY], pressed],
      pressAge: Math.max(0, age),
      open: w.mats[m + M.open],
      pointy: w.mats[m + M.pointy],
      // Atmosphere: the plates behind Roxi sit further into the dark (Omnis 02).
      fog: Math.max(w.mats[m + M.fog], Math.min(1, Math.max(0, (DEPTH_FOG_FROM - w.bodies[i * BODY + B.z]) / DEPTH_FOG_SPAN)) * DEPTH_FOG),
    };
  });
  if (!image || !FX.nexusPortal) return null;
  return (
    <Group transform={transform} opacity={opacity}>
      <Rect x={BOX.x} y={BOX.y} width={BOX.width} height={BOX.height}>
        <Shader source={FX.nexusPortal} uniforms={uniforms}>
          <ImageShader image={image} fit="cover" rect={BOX} />
        </Shader>
      </Rect>
    </Group>
  );
}

/** Her shadow from the window (AX-D083): length and darkness by the hour's light. */
const SHADOW = { base: 0.32, byLand: 0.28, byGold: 0.55, flatten: 0.42, dark: 0.16, darkByLand: 0.2, darkByGold: 0.14, blur: 7 } as const;
const GOLD_FROM = 0.5;
const GOLD_SPAN = 0.4;
const LIT_FROM = 0.1;
const LIT_SPAN = 0.3;
/** How much of a golden hour the sky shows: a low warm sun with land still lit (0 at noon and at night). */
function goldHour(sk: Sky): number {
  'worklet';
  const warm = Math.min(1, Math.max(0, (sk.glowAmt - GOLD_FROM) / GOLD_SPAN));
  const lit = Math.min(1, Math.max(0, (sk.land - LIT_FROM) / LIT_SPAN));
  return warm * lit;
}

/** Roxi as photographed: breathing, lit from behind, mirrored on the floor, and casting her shadow. */
function Roxi({ image, world, st, recede, mind, still, mirror = false, shadow }: {
  image: SkImage; world: SharedValue<World>; st: Stage; recede: SharedValue<{ a: number; s: number; dx: number }>; mind: SharedValue<Mind>; still: boolean; mirror?: boolean;
  /** Drawn as her shadow from the window (AX-D083), shaped by the sky of the hour. */
  shadow?: SharedValue<Sky>;
}) {
  const w0 = image.width();
  const h0 = image.height();
  // Her photograph on a fine mesh (roxiPuppet.ts): every pixel drawn is hers; the mesh bends so she breathes, shifts her weight,
  // turns toward the district coming to her and nods. Mesh points are in the photograph's pixels, scaled if the file differs.
  const kx = w0 / PHOTO.w;
  const ky = h0 / PHOTO.h;
  const textures = useMemo(() => ROXI_TEX.map((t) => ({ x: t.x * kx, y: t.y * ky })), [kx, ky]);
  const vertices = useDerivedValue(() => deform(poseAt(world.value.t, mind.value, still)).map((p) => ({ x: p.x * kx, y: p.y * ky })));
  const transform = useDerivedValue(() => {
    const r = recede.value;
    const k = (st.roxiH / h0) * r.s;
    const x = st.roxiX + r.dx * st.w - w0 * k * HALF;
    if (shadow) {
      // Laid on the floor toward the viewer: longer when the sun is low behind the window, short at night.
      const sk = shadow.value;
      const long = SHADOW.base + SHADOW.byLand * sk.land + SHADOW.byGold * goldHour(sk);
      return [{ translateX: x + w0 * k * HALF }, { translateY: st.floorY }, { scaleX: k }, { scaleY: -k * long * SHADOW.flatten }, { translateX: -w0 * HALF }, { translateY: -h0 }];
    }
    return [{ translateX: x }, { translateY: st.floorY }, { scaleX: k }, { scaleY: mirror ? -k : k }, { translateY: -h0 }];
  });
  const opacity = useDerivedValue(() => recede.value.a);
  const uniforms = useDerivedValue(() => {
    const w = world.value;
    const f = w.focus >= 0 && w.mode === 0 ? ACCENTS[w.focus] : GOLD_RGB;
    return {
      size: [w0, h0],
      time: w.t,
      rimColor: f.map((c, ch) => (c + GOLD_RGB[ch]) * HALF),
      rim: RIM_ROXI,
      materialize: Math.min(1, w.entry * K.entryBoost),
      mirror: mirror ? 1 : 0,
      shadow: shadow ? SHADOW.dark + SHADOW.darkByLand * shadow.value.land + SHADOW.darkByGold * goldHour(shadow.value) : 0,
    };
  });
  if (!FX.nexusRoxi) return null;
  const body = (
    <Group transform={transform} opacity={opacity}>
      <Vertices vertices={vertices} textures={textures} indices={ROXI_INDICES as number[]} mode="triangles">
        <Shader source={FX.nexusRoxi} uniforms={uniforms}>
          <ImageShader image={image} fit="fill" rect={{ x: 0, y: 0, width: w0, height: h0 }} />
        </Shader>
      </Vertices>
    </Group>
  );
  // A shadow is soft: blurred on screen, outside her transform, so the softness does not stretch with it.
  return shadow ? <Group layer={<Paint><Blur blur={SHADOW.blur} /></Paint>}>{body}</Group> : body;
}


/** The Atlas globe: top right at home, the centre of the room in Atlas. */
function Globe({ image, world, st, atlas, top }: { image: SkImage; world: SharedValue<World>; st: Stage; atlas: SharedValue<number>; top: number }) {
  // The globe appears with the header at the end of the intro film (AX-D079).
  const shown = useDerivedValue(() => introFrame(introClock.value.kind, introClock.value.s, introClock.value.skip).chrome);
  const transform = useDerivedValue(() => {
    const a = atlas.value;
    const x = (st.w - NX.globeRight) * (1 - a) + st.w * HALF * a;
    const y = (top - NX.stageTop + NX.globeDown) * (1 - a) + st.cy * a;
    const s = NX.globe * (1 - a) + K.globeAtlas * a;
    return [{ translateX: x }, { translateY: y }, { scale: s }];
  });
  const uniforms = useDerivedValue(() => {
    const w = world.value;
    return { time: w.t, spin: GLOBE_HOME + GLOBE_SWAY * Math.sin(w.t * GLOBE_RATE), energy: atlas.value };
  });
  if (!FX.nexusGlobe) return null;
  return (
    <Group transform={transform} opacity={shown}>
      <Rect x={BOX.x} y={BOX.y} width={BOX.width} height={BOX.height}>
        <Shader source={FX.nexusGlobe} uniforms={uniforms}>
          <ImageShader image={image} fit="fill" rect={{ x: 0, y: 0, width: image.width(), height: image.height() }} />
        </Shader>
      </Rect>
    </Group>
  );
}

/** A portal's touch target and its name, following the plate. */
function Hit({ i, world, unit, width, vis, focused, hidden, onPress, today }: {
  i: number; world: SharedValue<World>; unit: number; width: number; vis: SharedValue<number[]>; focused: boolean; hidden: boolean; onPress: (i: number) => void;
  /** Real events today in this civilization (live feed, non-demo); 0 shows nothing. */
  today: number;
}) {
  const p = PORTALS[i];
  // Readability (owner's review, AX-D060): a name never runs past the screen's edge, and the names
  // of plates behind Roxi are smaller and quieter, so the front ones read first and do not collide.
  const box = useAnimatedStyle(() => {
    const b = world.value.bodies;
    const o = i * BODY;
    const behind = Math.min(1, Math.max(0, (K.labelBack - b[o + B.z]) / (K.labelBack * 2)));
    const x = labelLeft(b[o + B.x], width);
    return {
      // Only the worlds in front of her are named; the ones behind sink into the dark unnamed (AX-D072).
      opacity: Math.min(1, Math.max(0, b[o + B.a] * K.labelFade - K.labelFloor)) * world.value.mats[i * MAT + M.materialize] * (1 - behind * BACK_DIM) * (vis.value[i] ?? 1) * Math.min(1, Math.max(0, (b[o + B.z] - NAMED_FROM) / NAMED_FADE)),
      transform: [{ translateX: x }, { translateY: b[o + B.y] - NX.hitH * HALF }, { scale: 1 - behind * BACK_SHRINK }],
    };
  });
  const label = useAnimatedStyle(() => ({ transform: [{ translateY: NX.labelAt * world.value.bodies[i * BODY + B.s] * unit }] }));
  if (hidden) return null;
  return (
      <Animated.View
        style={[styles.hit, box]}
        pointerEvents="none"
        accessible
        accessibilityRole="button"
        accessibilityLabel={today > 0 ? `${p.name}. ${p.line}. ${today} ${today === 1 ? 'novedad' : 'novedades'} hoy` : `${p.name}. ${p.line}`}
        accessibilityHint={p.open.kind === 'district' ? 'Abre el distrito' : 'Abre el espacio'}
        accessibilityActions={ACTIVATE}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'activate' && onPress(i)}
      >
        <Animated.View style={[styles.labelWrap, label]} pointerEvents="none">
          {focused ? (
            // The front name has a line of its own, wide enough for "Salud y Bienestar", and shrinks
            // rather than wrap; its line sits under it (it ran through two-line names, AX-D072).
            <View style={styles.focusName}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={FOCUS_MIN_SCALE} maxFontSizeMultiplier={FONT_GROW} style={[styles.labelFocus, LABEL_SHADOW]}>{p.name}</Text>
              <Animated.Text entering={FadeIn.duration(LINE_IN_MS).delay(LINE_DELAY_MS)} numberOfLines={1} maxFontSizeMultiplier={FONT_GROW} style={[styles.labelLine, LABEL_SHADOW]}>{p.line.toUpperCase()}{today > 0 ? ` · ${today} HOY` : ''}</Animated.Text>
            </View>
          ) : (
            <>
              <Text numberOfLines={2} maxFontSizeMultiplier={FONT_GROW} style={[styles.label, LABEL_SHADOW]}>{p.name}</Text>
              {today > 0 ? <Text maxFontSizeMultiplier={FONT_GROW} style={[styles.today, LABEL_SHADOW]}>● {today} hoy</Text> : null}
            </>
          )}
        </Animated.View>
      </Animated.View>
  );
}

const ACTIVATE = [{ name: 'activate' as const }];
/** Points kept between a name and the screen's edge, and how far a name's box reaches past the touch box. */
const LABEL_MARGIN = 6;
const LABEL_OVERHANG = 12;
/** How much quieter and smaller the names of the plates behind Roxi are. */
const BACK_DIM = 0.55;
const BACK_SHRINK = 0.18;
/** Name sizes as drawn (styles.label and styles.labelFocus), for the layout that keeps names apart. */
const LABEL_SMALL = { size: 10.5, line: 13 };
const LABEL_BIG = { size: 17, line: 21 };
/** Cinzel's capitals run wider than Geist: the front name is measured this much larger. */
const SERIF_WIDTH = 1.15;
/** Small names are spaced capitals, wider than lower case: measured this much larger. */
const CAPS_WIDTH = 1.3;
/** The front name's own line (points); it shrinks to as little as this share before it would wrap. */
const FOCUS_NAME_W = 260;
const FOCUS_MIN_SCALE = 0.62;
/** The phone's text-size setting may grow names only this much (larger ones wrapped and clipped, AX-D072). */
const FONT_GROW = 1.15;
/** Depth (cos of the ring angle) from which a world is named, and over how much depth its name fades in. */
// On the floor (AX-D078) only the worlds at the front of the oval carry names; the rest stay quiet.
const NAMED_FROM = 0.5;
/** Besides the front world, how many of the nearest worlds carry a name. */
const SIDE_NAMES = 2;
const NAMED_FADE = 0.28;
/** The focused district's line under its name (points). */
const LINE_H = 14;
const LABEL_MAX_W = NX.hitW + LABEL_OVERHANG * 2;
const LABEL_LIFT = 8;
/** The focused district's line fades in just after its name. */
const LINE_IN_MS = 380;
const LINE_DELAY_MS = 180;
const NAME_SMALL = PORTALS.map((p) => measure(p.name, LABEL_SMALL.size * CAPS_WIDTH, LABEL_SMALL.line, LABEL_MAX_W));
const NAME_BIG = PORTALS.map((p) => {
  const m = measure(p.name, LABEL_BIG.size * SERIF_WIDTH, LABEL_BIG.line, FOCUS_NAME_W);
  return { w: m.w, h: LABEL_BIG.line + LINE_H };
});
/** How fast names fade in or out when they make room for each other (per second), and how far quiet names dim when the studio is inactive. */
const LABEL_EASE = 6;
const INACTIVE_LABEL_DIM = 0.75;
/** The studio eases toward its state's look at this rate (per second); a floor projection fades out at this rate before the next one comes in. */
const STUDIO_EASE = 1.6;
const FLOOR_SWAP = 2.2;
/** How often the studio reads the clock for day and night (ms). */
const DAY_READ_MS = 60000;
const FLOOR_NONE = floorId('none');
const INACTIVE = stateId('inactivity');
/** Atmosphere on the plates behind Roxi: depth (cos of the ring angle) where it starts, and how thick it gets. */
const DEPTH_FOG_FROM = 0.2;
const DEPTH_FOG_SPAN = 1.2;
const DEPTH_FOG = 0.55;
/** The globe's radius in its own units (NEXUS_GLOBE_SKSL), and how generous its touch area is. */
const GLOBE_R = 70;
/** Targeting frame on the district in front of Roxi: corner length and gap (shares of the plate), the orbit's radius and dash, its speed. */
const GLOBE_HIT = 1.2;
/** Roxi's attention: how far to either side (share of the screen width) counts as fully left or right, and how fast it follows (per second). */
const LOOK_SPAN = 0.42;
/** A summoned world starts turning to her once the home has settled on screen (ms). */
const SUMMON_AFTER_MS = 450;
/** Which of her acts are announced on the civilizations' event line. */
const ACT_EVENT: Partial<Record<Act, RoxiAct>> = { examining: 'examine', acknowledging: 'acknowledge', anticipating: 'look' };
/** She is engaged while a district swings toward her or for this long after a touch (seconds). */
const ENGAGE_TOUCH_S = 2.5;
const ENGAGE_SPIN = 0.05;

/** Where a name sits horizontally: over its plate, but never past the screen's edge. */
function labelLeft(bx: number, width: number): number {
  'worklet';
  return Math.min(width - LABEL_MARGIN - LABEL_OVERHANG - NX.hitW, Math.max(LABEL_MARGIN + LABEL_OVERHANG, bx - NX.hitW * HALF));
}

/* eslint-disable ts-patterns/no-magic-numbers -- a style table: label sizes and the label's overhang past the touch box */
/** Look inside: the open button fades in once the camera has mostly arrived, just under her feet. */
const INSIDE_IN_MS = 260;
const INSIDE_DELAY_MS = 450;
const INSIDE_GAP = 6;
/** The open button's touch area (points), generous for a thumb. */
const INSIDE_HIT_W = 240;
const INSIDE_HIT_H = 48;

const styles = StyleSheet.create({
  insideBar: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 6 },
  insideOpen: {
    paddingHorizontal: 22, paddingVertical: 10, borderRadius: 22, backgroundColor: 'rgba(10,8,5,0.82)',
    borderWidth: 1, borderColor: 'rgba(250,210,110,0.6)',
  },
  insideOpenText: { fontFamily: 'Cinzel_700Bold', fontSize: 15, letterSpacing: 1.2, color: GOLD.ink },
  insideHint: { fontFamily: 'Geist_400Regular', fontSize: 12, color: 'rgba(255,246,226,0.75)' },
  hit: { position: 'absolute', left: 0, top: 0, width: NX.hitW, height: NX.hitH },
  labelWrap: { position: 'absolute', left: -12, right: -12, top: NX.hitH * HALF - 8, alignItems: 'center' },
  // Quiet names (AX-D072): spaced champagne capitals; only the world in front is in big gold.
  label: { fontFamily: 'Geist_500Medium', fontSize: 10.5, lineHeight: 13, letterSpacing: 1.3, textTransform: 'uppercase', color: 'rgba(238,220,182,0.9)', textAlign: 'center' },
  today: { fontFamily: 'GeistMono_400Regular', fontSize: 9, lineHeight: 12, letterSpacing: 0.6, color: 'rgba(255,214,130,0.95)', textAlign: 'center' },
  // The world in front is named in the gold Roman capitals of the YAVAYA letters (AX-D069).
  labelFocus: { fontFamily: 'Cinzel_700Bold', fontSize: 17, lineHeight: 21, letterSpacing: 1, color: GOLD.ink, textAlign: 'center' },
  focusName: { width: FOCUS_NAME_W, alignItems: 'center' },
  labelLine: { marginTop: 2, width: FOCUS_NAME_W, fontFamily: 'GeistMono_400Regular', fontSize: 9, lineHeight: 12, letterSpacing: 1.2, color: 'rgba(255,226,160,0.85)', textAlign: 'center' },
});
