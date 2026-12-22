import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { failed as noteFailure } from '../alerts/health';
import { advance, MAX_STEP, settle, type Gl, type Scene3D } from './kit';
import { due, freshPace, learn, SHARPNESS, tooMuch } from './pace';

/**
 * The window a live 3D scene is seen through (src/engine). It owns the drawing loop, so a scene
 * only says how one frame looks: it stops when nobody is looking, keeps to what this phone can
 * draw (pace.ts), and gives way to `fallback` when the phone cannot draw it at all.
 */

const MS = 1000;
const SAMPLES = 4;
/** After a pause a scene continues; it does not catch up with more than this. */
const LONGEST_S = 0.15;
/** Which of SHARPNESS this phone can draw. What one room found out, the next ones know, until the app is closed. */
let found = 0;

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
  const [level, setLevel] = useState(found);
  const sharpness = SHARPNESS[level];
  /** A phone that cannot keep up even with few pixels gets a picture that stands still, like somebody who asked for it. */
  const calm = still || !sharpness;
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const context = useRef<ExpoWebGLRenderingContext | null>(null);
  const loop = useRef({ handle: 0, last: 0, first: 0, frames: 0, pace: freshPace() });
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
    advance(scene.current, dt);
    gl.endFrameEXP();
  }, [scene]);

  /** Asks the GPU something, which it answers only after all that it was given before: then no frame is left waiting. */
  const finish = useCallback((limit: number) => {
    const at = loop.current;
    const asked = performance.now();
    context.current?.getError();
    at.pace = learn(at.pace, { frames: at.frames, spread: asked - at.first, waited: performance.now() - asked }, limit);
    at.frames = 0;
  }, []);

  const tick = useCallback((now: number) => {
    const at = loop.current;
    at.handle = requestAnimationFrame(tick);
    if (!sharpness || (at.last && !due(at.pace, now - at.last))) return;
    try {
      if (at.frames >= at.pace.batch) finish(sharpness.limit);
      if (at.frames === 0) at.first = performance.now();
      draw(at.last ? Math.min((now - at.last) / MS, LONGEST_S) : 0);
    } catch (error) {
      giveUp(error);
      return;
    }
    at.frames += 1;
    at.last = now;
    if (!tooMuch(at.pace, sharpness)) return;
    at.pace = freshPace();
    found = Math.max(found, level + 1);
    noteFailure(SHARPNESS[found] ? 'Too slow: drawn with fewer pixels' : 'Too slow: stands still', '3d');
    // With fewer pixels the window is made anew (below): nothing more is drawn in this one.
    if (SHARPNESS[found]) context.current = null;
    setLevel(found);
  }, [draw, finish, giveUp, level, sharpness]);

  const start = useCallback(() => {
    if (loop.current.handle || !context.current) return;
    Object.assign(loop.current, { last: 0, frames: 0, handle: requestAnimationFrame(tick) });
  }, [tick]);

  useEffect(() => {
    if (active && !calm) start();
    return () => {
      cancelAnimationFrame(loop.current.handle);
      loop.current.handle = 0;
    };
  }, [active, calm, start]);

  const drawAtRest = useCallback(() => {
    // Somebody turning a dial asks for many pictures: here too, one is finished before the next is begun.
    context.current?.getError();
    if (scene.current) settle(scene.current);
    draw(MAX_STEP);
  }, [draw, scene]);

  // Standing still: one picture now, and one more each time the screen says something changed.
  useEffect(() => {
    if (!calm || !active) return undefined;
    const handle = requestAnimationFrame(() => {
      try { drawAtRest(); } catch (error) { giveUp(error); }
    });
    return () => cancelAnimationFrame(handle);
  }, [calm, active, stir, drawAtRest, giveUp]);

  useEffect(() => () => {
    scene.current?.dispose();
    scene.current = null;
    context.current = null;
  }, [scene]);

  const ready = (gl: ExpoWebGLRenderingContext) => {
    try {
      context.current = gl;
      scene.current = make(gl as unknown as Gl, gl.drawingBufferWidth, gl.drawingBufferHeight);
      if (calm) drawAtRest();
      else if (active) start();
    } catch (error) {
      giveUp(error);
    }
  };

  if (failed) return <View style={style}>{fallback}</View>;
  // A dense screen draws a smaller picture and lets the GPU enlarge it: the same view for half the work.
  const { perPoint } = sharpness ?? SHARPNESS.at(-1)!;
  const shrink = Math.min(1, perPoint / PixelRatio.get());
  return (
    <View style={[styles.window, style]} onLayout={(event) => {
      const { width, height } = event.nativeEvent.layout;
      setBox((before) => (before && before.width === width && before.height === height ? before : { width, height }));
    }}>
      {box && box.width > 0 && box.height > 0 ? (
        <GLView
          // A new size, or fewer pixels, is a new picture: the context keeps the one it was born with.
          key={`${Math.round(box.width)}x${Math.round(box.height)}@${perPoint}`}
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
