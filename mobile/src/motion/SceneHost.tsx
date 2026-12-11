import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, interpolate, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useNav, type Rect } from '../navigation/Navigator';
import { routeKey, type Route } from '../navigation/routes';
import { DURATIONS, transitionFor, type TransitionKind } from './specs';
import { recordTransition } from './metrics';
import { spring, touch } from '../design/tokens';
import { useQuality } from '../performance/Quality';
import { cue } from './cues';
import { SceneBoundary } from './SceneBoundary';
import { SceneRoleContext, type SceneRole } from './sceneRole';
import { districtById } from '../districts/registry';

const KINDS: TransitionKind[] = ['spatial', 'return', 'swipe', 'focus', 'summon', 'dive', 'lateral', 'fade'];

type Scenes = { current: Route; previous: Route | null; kind: TransitionKind; origin: Rect | null; serial: number };

/**
 * The cinematic motion engine (Chapter 06). Places are scenes in one space:
 * moving deeper passes through the old scene and brings the new one up from
 * depth (from the touched object when there is one: a shared element);
 * returning reverses it; search, settings and the lab come into focus over the
 * dimmed scene; Roxi is summoned from the dock; the map is a camera dive.
 * Every run is measured. Swiping from the left edge scrubs the return with the
 * finger and can be abandoned midway. Reduced motion: 120 ms crossfades.
 */
export function SceneHost({ render: renderRoute, width, height }: { render: (route: Route) => ReactNode; width: number; height: number }) {
  const nav = useNav();
  const render = (route: Route, role: SceneRole) => (
    <SceneRoleContext.Provider value={role}>
      <SceneBoundary key={routeKey(route)} onBack={() => (nav.state.stack.length > 1 ? nav.back() : nav.home())}>{renderRoute(route)}</SceneBoundary>
    </SceneRoleContext.Provider>
  );
  const { reducedMotion, reportFrame } = useQuality();
  const [scenes, setScenes] = useState<Scenes>({ current: nav.top, previous: null, kind: 'fade', origin: null, serial: 0 });
  const [peek, setPeek] = useState(false);
  const progress = useSharedValue(1);
  const kind = useSharedValue(KINDS.indexOf('fade'));
  const origin = useSharedValue<Rect | null>(null);
  const drag = useSharedValue(0);
  // The kept home (AX-D071): whether it is the place on screen, the place leaving, and whether a back swipe peeks at it.
  const homeTop = useSharedValue(nav.top.name === 'home' ? 1 : 0);
  const homePrev = useSharedValue(0);
  const homeUnder = useSharedValue(nav.state.stack.length === 2 ? 1 : 0);
  const peeking = useSharedValue(0);
  const recording = useSharedValue(0);
  const frames = useSharedValue<number[]>([]);
  const planned = useRef(0);
  const stopCue = useRef<() => void>(() => undefined);

  useFrameCallback((f) => {
    if (recording.value) frames.value = [...frames.value, f.timestamp];
  });

  useEffect(() => {
    if (nav.state.serial === scenes.serial) return;
    const fromGesture = nav.meta.current.fromGesture;
    const k = transitionFor(nav.state.previous, nav.top, nav.state.direction, reducedMotion, fromGesture !== null);
    const start = fromGesture ?? 0;
    planned.current = DURATIONS[k];
    setScenes({ current: nav.top, previous: nav.state.previous, kind: k, origin: nav.meta.current.origin, serial: nav.state.serial });
    setPeek(false);
    peeking.value = 0;
    drag.value = 0;
    homeTop.value = nav.top.name === 'home' ? 1 : 0;
    homePrev.value = nav.state.previous?.name === 'home' ? 1 : 0;
    homeUnder.value = nav.state.stack.length === 2 ? 1 : 0;
    kind.value = KINDS.indexOf(k);
    origin.value = nav.meta.current.origin;
    stopCue.current();
    stopCue.current = cue(k === 'return' || k === 'swipe' ? 'back' : nav.top.name === 'district' ? 'districtOpen' : nav.top.name === 'roxi' ? 'roxi' : 'open');
    frames.value = [];
    recording.value = 1;
    progress.value = start;
    progress.value = withTiming(1, { duration: Math.max(60, DURATIONS[k] * (1 - start)), easing: Easing.bezier(0.2, 0, 0, 1) }, (done) => {
      recording.value = 0;
      if (done) runOnJS(finish)(frames.value);
    });
    nav.meta.current.fromGesture = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav.state.serial]);

  function finish(times: number[]) {
    setScenes((s) => ({ ...s, previous: null }));
    times.slice(1).forEach((t, i) => reportFrame(t - times[i]));
    recordTransition(KINDS[kind.value], scenes.current.name === nav.top.name ? nav.top.name : nav.top.name, planned.current, times, nav.meta.current.tapAt);
  }

  const incoming = useAnimatedStyle(() => incomingLook(progress.value, KINDS[kind.value], origin.value, drag.value, width, height));
  const outgoing = useAnimatedStyle(() => outgoingLook(progress.value, KINDS[kind.value], width, height, origin.value));
  // The kept home takes the part it plays now; resting under other places it is invisible and paused.
  const home = useAnimatedStyle(() => {
    if (homeTop.value) return incomingLook(progress.value, KINDS[kind.value], origin.value, drag.value, width, height);
    if (peeking.value && homeUnder.value) return underLook(drag.value);
    if (homePrev.value && progress.value < 1) return outgoingLook(progress.value, KINDS[kind.value], width, height, origin.value);
    return { opacity: 0 };
  });

  const under = useAnimatedStyle(() => underLook(drag.value));
  // A world opened from the home fades through its own colour on the way in (AX-D079).
  const tint = tintOf(scenes);
  const veil = useAnimatedStyle(() => ({ opacity: tint ? veilAt(progress.value, KINDS[kind.value]) : 0 }));

  const canGoBack = nav.state.stack.length > 1;
  const parent = canGoBack ? nav.state.stack[nav.state.stack.length - 2] : null;
  const swipe = Gesture.Pan()
    .enabled(canGoBack && !reducedMotion)
    .activeOffsetX(12)
    .failOffsetY([-14, 14])
    .onBegin(() => {
      peeking.value = 1;
      runOnJS(setPeek)(true);
    })
    .onChange((e) => {
      drag.value = Math.max(0, Math.min(1, e.translationX / width));
    })
    .onEnd((e) => {
      const commit = drag.value > 0.33 || e.velocityX > 800;
      if (commit) {
        runOnJS(commitBack)(drag.value);
      } else {
        drag.value = withSpring(0, spring.smooth, () => {
          peeking.value = 0;
          runOnJS(setPeek)(false);
        });
      }
    });

  function commitBack(fraction: number) {
    nav.meta.current.fromGesture = fraction;
    nav.back();
  }

  // One home for the whole run, at the bottom (AX-D071): opening a place fades it out and keeps it,
  // paused; coming back fades the same home in, so its 3D room is never created twice.
  const homeRoute = nav.state.stack[0];
  const homeRole = homeRoleOf(scenes, peek && parent?.name === 'home');
  const homeShown = homeRole === 'current';

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View
        key="home:kept"
        style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, home]}
        pointerEvents={homeShown ? 'auto' : 'none'}
        aria-hidden={!homeShown}
      >
        {render(homeRoute, homeRole)}
      </Animated.View>
      {peek && parent && parent.name !== 'home' && !scenes.previous ? (
        <Animated.View key={`under:${routeKey(parent)}`} style={[StyleSheet.absoluteFill, under]} pointerEvents="none">
          {render(parent, 'under')}
        </Animated.View>
      ) : null}
      {scenes.previous && scenes.previous.name !== 'home' ? (
        <Animated.View key={`out:${routeKey(scenes.previous)}:${scenes.serial}`} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, outgoing]} pointerEvents="none">
          {render(scenes.previous, 'outgoing')}
        </Animated.View>
      ) : null}
      {tint && scenes.previous?.name === 'home' ? (
        <Animated.View key={`veil:${scenes.serial}`} pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint }, veil]} />
      ) : null}
      {scenes.current.name !== 'home' ? (
        <Animated.View key={`in:${routeKey(scenes.current)}`} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, incoming]}>
          {render(scenes.current, 'current')}
        </Animated.View>
      ) : null}
      {canGoBack ? (
        <GestureDetector gesture={swipe}>
          <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: touch.edgeGesture }} accessible={false} />
        </GestureDetector>
      ) : null}
    </View>
  );
}

/** The part the kept home plays: on screen, leaving, peeked at under a back swipe, or resting hidden. */
function homeRoleOf(scenes: Scenes, peekedAt: boolean): SceneRole {
  if (scenes.current.name === 'home') return 'current';
  if (scenes.previous?.name === 'home') return 'outgoing';
  return peekedAt ? 'under' : 'kept';
}

/* eslint-disable ts-patterns/no-magic-numbers -- transition curves: opacities, scales and offsets of each kind of move */
type Look = { opacity: number; transform?: ({ translateX: number } | { translateY: number } | { scale: number })[]; borderRadius?: number };

/** The place arriving, at progress p of a move of kind k (a back swipe in progress drags it with the finger). */
function incomingLook(p: number, k: TransitionKind, o: Rect | null, d: number, width: number, height: number): Look {
  'worklet';
  if (d > 0) return { opacity: 1, transform: [{ translateX: d * width }, { scale: 1 - d * 0.04 }], borderRadius: d * 28 };
  const fromTouch = o !== null && o.width > 0 && Number.isFinite(o.x + o.y + o.width + o.height);
  if (k === 'spatial' && fromTouch) {
    return {
      opacity: interpolate(p, [0, 0.25, 1], [0, 1, 1]),
      borderRadius: interpolate(p, [0, 1], [24, 0]),
      transform: [
        { translateX: interpolate(p, [0, 1], [o.x + o.width / 2 - width / 2, 0]) },
        { translateY: interpolate(p, [0, 1], [o.y + o.height / 2 - height / 2, 0]) },
        { scale: interpolate(p, [0, 1], [o.width / width, 1]) },
      ],
    };
  }
  const looks: Record<TransitionKind, () => Look> = {
    spatial: () => ({ opacity: p, transform: [{ scale: interpolate(p, [0, 1], [0.92, 1]) }] }),
    return: () => ({ opacity: interpolate(p, [0, 1], [0.4, 1]), transform: [{ scale: interpolate(p, [0, 1], [1.05, 1]) }] }),
    swipe: () => ({ opacity: interpolate(p, [0, 1], [0.5, 1]), transform: [{ scale: interpolate(p, [0, 1], [0.95, 1]) }] }),
    focus: () => ({ opacity: p, transform: [{ translateY: interpolate(p, [0, 1], [-24, 0]) }] }),
    summon: () => ({ opacity: p, transform: [{ translateY: interpolate(p, [0, 1], [height * 0.18, 0]) }, { scale: interpolate(p, [0, 1], [0.8, 1]) }] }),
    dive: () => ({ opacity: p, transform: [{ scale: interpolate(p, [0, 1], [1.22, 1]) }] }),
    lateral: () => ({ opacity: p, transform: [{ translateX: interpolate(p, [0, 1], [16, 0]) }] }),
    fade: () => ({ opacity: p, transform: [] }),
  };
  return looks[k]();
}

/** The colour a world's place fades through as it opens from the home: its accent, or none. */
function tintOf(scenes: Scenes): string | null {
  if (scenes.previous?.name !== 'home' || !scenes.origin) return null;
  if (scenes.current.name === 'district') return districtById(scenes.current.id)?.accent ?? null;
  if (scenes.current.name === 'web' && scenes.current.path === '/violeta') return VIOLET;
  return null;
}
const VIOLET = '#C59BFF';

/** How strong the colour veil is at progress p: it rises as the camera glides in, and clears as the place arrives. */
function veilAt(p: number, k: TransitionKind): number {
  'worklet';
  return k === 'spatial' ? interpolate(p, [0, 0.38, 0.72, 1], [0, 0.42, 0.18, 0], 'clamp') : 0;
}

/** The place leaving, at progress p of a move of kind k; from a touched world the camera glides into it. */
function outgoingLook(p: number, k: TransitionKind, width: number, height = 0, o: Rect | null = null): Look {
  'worklet';
  const fromTouch = o !== null && o.width > 0 && Number.isFinite(o.x + o.y + o.width + o.height);
  if (k === 'spatial' && fromTouch) {
    // The camera glides into the world that was touched: the room grows around it, the world comes to the centre.
    const zoom = interpolate(p, [0, 1], [1, 1.9]);
    const cx = o.x + o.width / 2 - width / 2;
    const cy = o.y + o.height / 2 - height / 2;
    return {
      opacity: interpolate(p, [0, 0.5, 1], [1, 0.75, 0], 'clamp'),
      transform: [{ translateX: -cx * zoom * p }, { translateY: -cy * zoom * p }, { scale: zoom }],
    };
  }
  const shrink = (to: number): Look => ({ opacity: 1 - p, transform: [{ scale: interpolate(p, [0, 1], [1, to]) }] });
  const looks: Record<TransitionKind, () => Look> = {
    spatial: () => shrink(1.07),
    return: () => shrink(0.9),
    swipe: () => ({ opacity: interpolate(p, [0, 1], [1, 0.2]), transform: [{ translateX: interpolate(p, [0, 1], [0, width]) }], borderRadius: 28 }),
    focus: () => ({ opacity: interpolate(p, [0, 1], [1, 0.0]), transform: [{ scale: interpolate(p, [0, 1], [1, 0.96]) }] }),
    summon: () => ({ opacity: interpolate(p, [0, 1], [1, 0.0]), transform: [{ scale: interpolate(p, [0, 1], [1, 0.96]) }] }),
    dive: () => shrink(0.9),
    lateral: () => ({ opacity: 1 - p, transform: [{ translateX: interpolate(p, [0, 1], [0, -16]) }] }),
    fade: () => ({ opacity: 1 - p }),
  };
  return looks[k]();
}

/** The parent place showing under a back swipe, d = how far the finger has dragged (0..1). */
function underLook(d: number): Look {
  'worklet';
  return { opacity: 0.5 + d * 0.5, transform: [{ scale: 0.95 + d * 0.05 }] };
}
/* eslint-enable ts-patterns/no-magic-numbers */
