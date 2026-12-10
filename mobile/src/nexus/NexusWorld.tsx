/* eslint-disable ts-patterns/no-param-reassign -- the room's size and motion setting live on one long-lived object read by the render loop */
import { Component, useEffect, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Fog, type PerspectiveCamera } from 'three';
import type { Phase } from './choreo';
import { PORTALS } from './portals';
import { ROXI_GL } from './art';
import { GOLD } from './theme';
import { Canvas, loadTexture, useFrame, useThree } from './world/platform';
import { ROOM, buildRoom, choose, frame, makeRoom, stop, touchAt, type Snap } from './world/scene';
import { reasonOf } from './world/guard';
import { BLANK_REASON, advanceWatch, makeWatch, probed, type Verdict } from './world/watch';
import { TIERS, govern, makeGovernor, startTier } from './world/governor';

export type WorldApi = { choose: (i: number) => void; stop: () => boolean; touchAt: (x: number, y: number) => number };
type Props = {
  snap: MutableRefObject<Snap | null>;
  apiRef: MutableRefObject<WorldApi | null>;
  onPhase: (p: Phase, portal: number) => void;
  onReady: () => void;
  /** The room's pixels are on screen: the start is safe (AX-D052). */
  onDrawn: () => void;
  /** The room drew and kept up: remember this phone, so it is not tested for speed again. */
  onProven: () => void;
  onFail: (reason: string) => void;
  still: boolean;
  /** This phone already passed on this app version: speed is not judged. */
  proven: boolean;
  /** The home is resting hidden under another place: nothing is drawn, timed or checked (AX-D071). */
  paused?: boolean;
};

const IDS = PORTALS.map((p) => p.id);
const ACCENTS = PORTALS.map((p) => p.accent);
const FPS_FLOOR = 20;
const MAX_DT = 1 / FPS_FLOOR;
/** Pixel ratio: sharp on a phone, capped so the GPU is not asked for 3x. */
const MAX_DPR = 2;
/** Above zero, this frame callback draws the scene itself (react-three-fiber stops drawing), so a drawing fault is caught here. */
const DRAWS = 1;
const DPR: [number, number] = [1, MAX_DPR];
/**
 * Only the web canvas can change its resolution. expo-gl draws at the screen's own pixel ratio
 * (react-three-fiber sets it on every render), so asking the phone for another ratio only makes the
 * GPU's picture and the screen disagree. It is the suspected cause of a second start, already at the
 * high tier, drawing nothing (AX-D070). On the phone the governor now only thins the motes.
 */
const SETS_DPR = Platform.OS === 'web';
const MS_PER_S = 1000;
/** The studio's dark air: worlds from this depth on fade into it (room units). */
// eslint-disable-next-line ts-patterns/no-magic-numbers -- a colour and two depths in room units
// Closer and thicker than 0.10.6 (AX-D072): the worlds behind her sink into the dark.
const FOG = { color: '#07060a', near: 5.7, far: 10.8 } as const;
// eslint-disable-next-line ts-patterns/no-magic-numbers -- camera clip planes, in room units
const CAMERA = { fov: ROOM.fov, near: 0.05, far: 80, position: [0, 0, 0] as [number, number, number] };

/**
 * The Nexus room in 3D (AX-05): Roxi and the sixteen miniature worlds in one
 * space, drawn by three.js on the GPU. It never takes touches itself; the
 * stage's one gesture detector does, and tells the room where the finger
 * landed. If the GPU path fails, the stage keeps its 2D portals.
 */
export function NexusWorld(props: Props) {
  return (
    <Boundary onFail={props.onFail}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Canvas
          style={StyleSheet.absoluteFill}
          gl={{ antialias: true, alpha: true }}
          dpr={DPR}
          camera={CAMERA}
        >
          <RoomView {...props} />
        </Canvas>
      </View>
    </Boundary>
  );
}

function RoomView({ snap, apiRef, onPhase, onReady, onDrawn, onProven, onFail, still, proven, paused = false }: Props) {
  const { camera, size, scene, setDpr } = useThree();
  const phaseRef = useRef(onPhase);
  phaseRef.current = onPhase;
  const failRef = useRef(onFail);
  failRef.current = onFail;
  const texture = useMemo(() => loadTexture(ROXI_GL, (e) => failRef.current(`texture: ${reasonOf(e)}`)), []);
  const built = useMemo(() => buildRoom(IDS, ACCENTS, GOLD.mid, texture), [texture]);
  const room = useMemo(() => makeRoom(built, camera as PerspectiveCamera, (p, i) => phaseRef.current(p, i)), [built, camera]);
  room.w = size.width;
  room.h = size.height;
  room.still = still;

  // Atmospheric depth (Ascension 02): worlds further back sink into the studio's dark air.
  useEffect(() => {
    scene.fog = new Fog(FOG.color, FOG.near, FOG.far);
    return () => {
      scene.fog = null;
    };
  }, [scene]);
  // Adaptive quality (Ascension 06, world/governor.ts): resolution and effects follow how the phone keeps up.
  const governor = useRef(makeGovernor(startTier(proven || Platform.OS === 'web')));
  useEffect(() => {
    const spec = TIERS[governor.current.tier];
    room.tier = spec;
    room.dpr = spec.dpr;
    if (SETS_DPR) setDpr(spec.dpr);
  }, [room, setDpr]);

  useEffect(() => {
    apiRef.current = {
      choose: (i) => choose(room, i, room.lastT),
      stop: () => stop(room, room.lastT),
      touchAt: (x, y) => touchAt(room, x, y),
    };
    onReady();
    return () => {
      apiRef.current = null;
    };
  }, [room, apiRef, onReady]);

  // When the room hands back to 2D is decided by plain, tested rules (world/watch.ts): pixels are
  // looked for once the entry has finished, and speed is judged after a warm-up, until proven.
  const watch = useRef(makeWatch(proven || Platform.OS === 'web'));
  const broken = useRef(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  useFrame((state, dt) => {
    if (broken.current || pausedRef.current) return;
    const s = snap.current;
    try {
      if (s) frame(room, s, Math.min(dt, MAX_DT));
      state.gl.render(state.scene, state.camera);
    } catch (e) {
      broken.current = true;
      onFail(`draw: ${reasonOf(e)}`);
      return;
    }
    const g = govern(governor.current, dt * MS_PER_S);
    governor.current = g.g;
    if (g.changed) {
      const spec = TIERS[g.g.tier];
      room.tier = spec;
      room.dpr = spec.dpr;
      if (SETS_DPR) setDpr(spec.dpr);
    }
    const a = advanceWatch(watch.current, dt, s?.entry ?? 0);
    const look = a.probe ? probed(a.w, drewSomething(state.gl.getContext())) : { w: a.w, verdict: 'none' as Verdict };
    watch.current = look.w;
    [a.verdict, look.verdict].forEach((v) => {
      if (v === 'drawn') onDrawn();
      if (v === 'proven') onProven();
      if (v !== 'blank' && v !== 'slow') return;
      broken.current = true;
      onFail(v === 'blank' ? BLANK_REASON : `slow: ${Math.round(look.w.frames / Math.max(look.w.measured, MAX_DT))} fps`);
    });
  }, DRAWS);

  return <primitive object={built.root} dispose={null} />;
}

/** Rows of the screen (shares of its height) read across their full width for drawn pixels: Roxi, the ring, the floor. */
// eslint-disable-next-line ts-patterns/no-magic-numbers -- shares of the screen height, read for pixels
const ROWS: readonly number[] = [0.3, 0.42, 0.5, 0.58, 0.7];

/** Whether the frame just drawn left any pixel on the screen. A read that fails counts as drawn (nothing is known). */
function drewSomething(gl: WebGLRenderingContext): boolean {
  try {
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    const px = new Uint8Array(w * 4);
    return ROWS.some((fy) => {
      gl.readPixels(0, Math.floor(h * fy), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px.some((v) => v > 0);
    });
  } catch {
    return true;
  }
}

/** If the GPU path throws, say so once and let the stage fall back to its 2D portals. */
class Boundary extends Component<{ onFail: (reason: string) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onFail(reasonOf(error));
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
