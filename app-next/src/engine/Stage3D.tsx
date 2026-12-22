import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { MAX_STEP, settle, type Gl, type Scene3D } from './kit';

/**
 * The window a live 3D scene is seen through (src/engine). It owns the drawing loop, so a scene
 * only says how one frame looks: it stops when nobody is looking, slows down on a phone that
 * cannot keep up, and gives way to `fallback` when the phone cannot draw it at all.
 */

/** Drawing more pixels than this per point costs a small phone a lot and shows almost nothing. */
const SHARPEST = 2;
const MS = 1000;
/** Frames measured before deciding whether to draw every second one, and the time each may take. */
const TRIAL_FRAMES = 40;
const SLOW_FRAME_S = 0.03;
const SAMPLES = 4;

type Props<T extends Scene3D> = {
  /** Builds the scene once, on the phone's own context. Must not change between renders. */
  make: (gl: Gl, width: number, height: number) => T;
  /** Where the screen finds the scene, to tell it what the member touched. */
  scene: RefObject<T | null>;
  active: boolean;
  /** Reduced motion: the scene is drawn when it changes (`stir`), not all the time. */
  still?: boolean;
  /** Bumped by the screen when something changed while `still`. */
  stir?: number;
  fallback?: ReactNode;
  onFail?: (error: unknown) => void;
  style?: StyleProp<ViewStyle>;
};

export function Stage3D<T extends Scene3D>({ make, scene, active, still = false, stir = 0, fallback = null, onFail, style }: Props<T>) {
  const [failed, setFailed] = useState(false);
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const context = useRef<ExpoWebGLRenderingContext | null>(null);
  const loop = useRef({ handle: 0, last: 0, seen: 0, spent: 0, half: false, odd: false });
  const failing = useRef(onFail);
  failing.current = onFail;

  const giveUp = useCallback((error: unknown) => {
    cancelAnimationFrame(loop.current.handle);
    loop.current.handle = 0;
    failing.current?.(error);
    setFailed(true);
  }, []);

  const draw = useCallback((dt: number) => {
    const gl = context.current;
    if (!gl || !scene.current) return;
    scene.current.frame(dt);
    gl.endFrameEXP();
  }, [scene]);

  const tick = useCallback((now: number) => {
    const at = loop.current;
    const dt = at.last ? (now - at.last) / MS : 0;
    at.last = now;
    if (at.seen < TRIAL_FRAMES) {
      at.seen += 1;
      at.spent += dt;
      if (at.seen === TRIAL_FRAMES) at.half = at.spent / TRIAL_FRAMES > SLOW_FRAME_S;
    }
    at.odd = !at.odd;
    try {
      if (!at.half || at.odd) draw(Math.min(dt * (at.half ? 2 : 1), MAX_STEP));
      at.handle = requestAnimationFrame(tick);
    } catch (error) {
      giveUp(error);
    }
  }, [draw, giveUp]);

  const start = useCallback(() => {
    if (loop.current.handle || !context.current) return;
    loop.current.last = 0;
    loop.current.handle = requestAnimationFrame(tick);
  }, [tick]);

  useEffect(() => {
    if (active && !still) start();
    return () => {
      cancelAnimationFrame(loop.current.handle);
      loop.current.handle = 0;
    };
  }, [active, still, start]);

  const drawAtRest = useCallback(() => {
    if (scene.current) settle(scene.current);
    draw(MAX_STEP);
  }, [draw, scene]);

  // Standing still: one picture now, and one more each time the screen says something changed.
  useEffect(() => {
    if (!still || !active) return undefined;
    const handle = requestAnimationFrame(() => {
      try { drawAtRest(); } catch (error) { giveUp(error); }
    });
    return () => cancelAnimationFrame(handle);
  }, [still, active, stir, drawAtRest, giveUp]);

  useEffect(() => () => {
    scene.current?.dispose();
    scene.current = null;
    context.current = null;
  }, [scene]);

  const ready = (gl: ExpoWebGLRenderingContext) => {
    try {
      context.current = gl;
      scene.current = make(gl as unknown as Gl, gl.drawingBufferWidth, gl.drawingBufferHeight);
      if (still) drawAtRest();
      else if (active) start();
    } catch (error) {
      giveUp(error);
    }
  };

  if (failed) return <View style={style}>{fallback}</View>;
  // A dense screen draws a smaller picture and lets the GPU enlarge it: the same view for half the work.
  const shrink = Math.min(1, SHARPEST / PixelRatio.get());
  return (
    <View style={[styles.window, style]} onLayout={(event) => {
      const { width, height } = event.nativeEvent.layout;
      setBox((before) => (before && before.width === width && before.height === height ? before : { width, height }));
    }}>
      {box && box.width > 0 && box.height > 0 ? (
        <GLView
          // A new size is a new picture: the context keeps the one it was born with.
          key={`${Math.round(box.width)}x${Math.round(box.height)}`}
          msaaSamples={SAMPLES}
          onContextCreate={ready}
          pointerEvents="none"
          style={{ width: box.width * shrink, height: box.height * shrink, transformOrigin: 'top left', transform: [{ scale: 1 / shrink }] }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ window: { overflow: 'hidden' } });
