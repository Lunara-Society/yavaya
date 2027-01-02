import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AppState, PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { advance, isCold, MAX_STEP, settle, type Gl, type Scene3D } from './kit';
import { due, freshPace, learn, sceneInterval, SHARPNESS, tooMuch } from './pace';

/**
 * The window a live 3D scene is seen through (src/engine). It owns the drawing loop, so a scene
 * only says how one frame looks: it stops when nobody is looking, keeps to what this phone can
 * draw (pace.ts), and gives way to `fallback` when the phone cannot draw it at all.
 */

const MS = 1000;
const SAMPLES = 4;
/** More than any scene has. */
const MOST_PAINTS = 40;
/** After a pause a scene continues; it does not catch up with more than this. */
const LONGEST_S = 0.15;
/** Where the point of the picture that is asked for is put. Nobody looks at it. */
const POINT = new Uint8Array(4);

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
  // A slow street must never turn the next room into a still. Keep the
  // resolution budget, pacing and recovery local to this mounted scene.
  const [level, setLevel] = useState(0);
  const sharpness = SHARPNESS[level]!;
  const [foreground,setForeground]=useState(AppState.currentState==='active');
  useEffect(()=>{
    const listener=AppState.addEventListener('change',state=>setForeground(state==='active'));
    return ()=>listener.remove();
  },[]);
  const visible = active && foreground && !failed;
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const context = useRef<ExpoWebGLRenderingContext | null>(null);
  const loop = useRef({ handle: 0, last: 0, first: 0, own: 0, frames: 0, pace: freshPace() });
  const failing = useRef(onFail);
  failing.current = onFail;

  const giveUp = useCallback((error: unknown) => {
    cancelAnimationFrame(loop.current.handle);
    loop.current.handle = 0;
    failing.current?.(error);
    setFailed(true);
  }, []);

  /** `finished`: called once the frame is said and before it is shown, when it is the last of a batch. */
  const draw = useCallback((dt: number, finished?: (gl: ExpoWebGLRenderingContext) => void) => {
    const gl = context.current;
    if (!gl || !scene.current) return;
    advance(scene.current, dt);
    finished?.(gl);
    gl.endFrameEXP();
  }, [scene]);

  /** One frame of the loop. The last of a batch is asked for a point of its picture: the phone only has it when all is drawn. */
  const next = useCallback((dt: number, limit: number) => {
    const at = loop.current;
    const began = performance.now();
    if (at.frames === 0) Object.assign(at, { first: began, own: 0 });
    at.frames += 1;
    const asks = at.frames >= at.pace.batch;
    const cold = context.current !== null && isCold(context.current);
    // Its time begins when it is first seen: what comes in, comes in before somebody's eyes.
    draw(cold ? 0 : dt, asks ? (gl) => {
      const said = performance.now();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, POINT);
      at.pace = learn(at.pace, { frames: at.frames, spread: said - at.first, own: (at.own + said - began) / at.frames, waited: performance.now() - said }, limit);
      at.frames = 0;
    } : undefined);
    if (!asks) at.own += performance.now() - began;
    // While its paints are being made, one a picture, how long that takes says nothing about what comes after.
    if (cold) at.pace = freshPace();
  }, [draw]);

  const tick = useCallback((now: number) => {
    const at = loop.current;
    at.handle = requestAnimationFrame(tick);
    const interval=sceneInterval(at.pace,level);
    if (at.last && (now-at.last<interval || !due(at.pace, now-at.last))) return;
    try {
      next(at.last ? Math.min((now - at.last) / MS, LONGEST_S) : 0, sharpness.limit);
    } catch (error) {
      giveUp(error);
      return;
    }
    at.last = now;
    if (!tooMuch(at.pace,sharpness)) return;
    if (process.env.EXPO_PUBLIC_CHECK==='1' && !interval)
      console.info('[3d] '+(SHARPNESS[level+1]?'lower resolution':'paced frames'));
    if (!SHARPNESS[level+1]) {
      at.pace.batch=1;
      return;
    }
    cancelAnimationFrame(at.handle);
    at.handle=0;
    at.pace=freshPace();
    // The next surface owns a new GL context. Never draw on the old one.
    context.current=null;
    const previous=scene.current;
    scene.current=null;
    try { previous?.dispose(); } catch (error) { giveUp(error); return; }
    setLevel(level+1);
  }, [giveUp, level, next, sharpness, scene]);

  const start = useCallback(() => {
    if (loop.current.handle || !context.current) return;
    Object.assign(loop.current, { last: 0, frames: 0, handle: requestAnimationFrame(tick) });
  }, [tick]);

  useEffect(() => {
    if (visible && !still) start();
    return () => {
      cancelAnimationFrame(loop.current.handle);
      loop.current.handle = 0;
    };
  }, [visible, still, start]);

  const drawAtRest = useCallback(() => {
    // Somebody turning a dial asks for many pictures: here too, one is finished before the next is begun.
    context.current?.finish();
    context.current?.getError();
    if (scene.current) settle(scene.current);
    draw(MAX_STEP);
    // Nobody will ask for another picture: this one is only done when it can be seen.
    Array.from({ length: MOST_PAINTS }).every(() => { const cold = Boolean(context.current && isCold(context.current)); if (cold) draw(0); return cold; });
  }, [draw, scene]);

  // Standing still: one picture now, and one more each time the screen says something changed.
  useEffect(() => {
    if (!still || !visible) return undefined;
    const handle = requestAnimationFrame(() => {
      try { drawAtRest(); } catch (error) { giveUp(error); }
    });
    return () => cancelAnimationFrame(handle);
  }, [still, visible, stir, drawAtRest, giveUp]);

  useEffect(() => () => {
    scene.current?.dispose();
    scene.current = null;
    context.current = null;
  }, [scene]);

  const ready = (gl: ExpoWebGLRenderingContext) => {
    try {
      context.current = gl;
      scene.current = make(gl as unknown as Gl, gl.drawingBufferWidth, gl.drawingBufferHeight);
      if (visible && still) drawAtRest();
      else if (visible) start();
    } catch (error) {
      giveUp(error);
    }
  };

  if (failed) return <View style={style}>{fallback}</View>;
  // A dense screen draws a smaller picture and lets the GPU enlarge it: the same view for half the work.
  const { perPoint } = sharpness;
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
