/* eslint-disable ts-patterns/no-param-reassign -- the room's size and motion setting live on one long-lived object read by the render loop */
import { Component, useEffect, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { PerspectiveCamera } from 'three';
import type { Phase } from './choreo';
import { PORTALS } from './portals';
import { ROXI_GL } from './art';
import { GOLD } from './theme';
import { Canvas, loadTexture, useFrame, useThree } from './world/platform';
import { ROOM, buildRoom, choose, frame, makeRoom, stop, touchAt, type Snap } from './world/scene';
import { reasonOf } from './world/guard';

export type WorldApi = { choose: (i: number) => void; stop: () => boolean; touchAt: (x: number, y: number) => number };
type Props = {
  snap: MutableRefObject<Snap | null>;
  apiRef: MutableRefObject<WorldApi | null>;
  onPhase: (p: Phase, portal: number) => void;
  onReady: () => void;
  /** The first frames are on screen: the start is safe (AX-D052). */
  onDrawn: () => void;
  onFail: (reason: string) => void;
  still: boolean;
};

const IDS = PORTALS.map((p) => p.id);
const ACCENTS = PORTALS.map((p) => p.accent);
const FPS_FLOOR = 20;
const MAX_DT = 1 / FPS_FLOOR;
/** The room watches its first seconds on a phone; slower than this many frames a second, it hands back to the 2D portals (AX-D030). */
const WATCH_S = 4;
const SLOWEST_FPS = 24;
/** Pixel ratio: sharp on a phone, capped so the GPU is not asked for 3x. */
const MAX_DPR = 2;
/** Frames drawn without fault before the start counts as safe. */
const SAFE_FRAMES = 30;
/** Above zero, this frame callback draws the scene itself (react-three-fiber stops drawing), so a drawing fault is caught here. */
const DRAWS = 1;
const DPR: [number, number] = [1, MAX_DPR];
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

function RoomView({ snap, apiRef, onPhase, onReady, onDrawn, onFail, still }: Props) {
  const { camera, size } = useThree();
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

  const watch = useRef({ frames: 0, seconds: 0, done: Platform.OS === 'web', drawn: 0, broken: false });
  useFrame((state, dt) => {
    const w = watch.current;
    if (w.broken) return;
    try {
      const s = snap.current;
      if (s) frame(room, s, Math.min(dt, MAX_DT));
      state.gl.render(state.scene, state.camera);
    } catch (e) {
      w.broken = true;
      onFail(`draw: ${reasonOf(e)}`);
      return;
    }
    w.drawn += 1;
    if (w.drawn === SAFE_FRAMES) onDrawn();
    if (w.done) return;
    w.frames += 1;
    w.seconds += dt;
    if (w.seconds < WATCH_S) return;
    w.done = true;
    const fps = w.frames / w.seconds;
    if (fps < SLOWEST_FPS) onFail(`slow: ${Math.round(fps)} fps`);
  }, DRAWS);

  return <primitive object={built.root} dispose={null} />;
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
