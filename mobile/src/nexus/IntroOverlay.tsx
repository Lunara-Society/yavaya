/* eslint-disable ts-patterns/no-magic-numbers -- a film's frame: the launch Guardian's size, the bars' height and the button's place, each named once */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KEYS, readJson, writeJson } from '../core/store';
import { cue } from '../motion/cues';
import { useQuality } from '../performance/Quality';
import { T } from '../design/Text';
import { space } from '../design/tokens';
import { INTRO_FULL, INTRO_NONE, INTRO_WAIT, SHEETS, SKIP_S, introFrame, introKindFor, type IntroKind } from './intro';
import { guardianSpot, introClock, onIntro, whenStageSettled } from './introClock';
import { GUARDIAN } from './art';

/**
 * The phone's launch screen shows the Guardian this wide, and the film starts from it. Android
 * draws launch icons in its own 192 dp circle (measured on the owner's phone: about 190 dp), not
 * at app.json's imageWidth of 180, which the other platforms use.
 */
const LAUNCH_GUARDIAN = Platform.OS === 'android' ? 192 : 180;
/** The longest the film waits for the home's room before it starts anyway. */
const STAGE_WAIT_MS = 3000;
/**
 * The launch screen fades out over the waiting frame; the Guardian holds still at least this long,
 * so the fading launch badge and the flying one are never seen as two Guardians.
 */
const HOLD_AT_LEAST_MS = 450;
/** "Saltar" is gone by the time the header is half in. */
const SKIP_GONE_BY = 2;
/** The film's black bars, each this share of the screen's height. */
const BAR_SHARE = 0.085;
const MS = 1000;
const HALF = 0.5;
/** Roxi's sound comes as she starts to form in the full film (seconds). */
const ROXI_CUE_S = 2.8;

/**
 * Runs the intro film (AX-D079; the timing sheet is intro.ts). It replaces the old
 * awakening: it draws only what the home itself cannot: the launch Guardian's flight to its
 * place over YAVAYA, the film's black bars, and "Saltar". The home under it plays the rest
 * (the window, the room, Roxi, the worlds) from the same clock. A tap anywhere skips.
 */
export function IntroOverlay({ enabled }: { enabled: boolean }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { reducedMotion } = useQuality();
  const [kind, setKind] = useState<IntroKind>(INTRO_WAIT);
  const s = useSharedValue(0);
  const skip = useSharedValue(0);
  const kindRef = useRef<IntroKind>(INTRO_WAIT);
  const roxiCue = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopSound = useRef<() => void>(() => undefined);

  const end = useCallback(() => {
    if (kindRef.current === INTRO_FULL) void writeJson(KEYS.intro, { seenFull: true });
    kindRef.current = INTRO_NONE;
    if (roxiCue.current) clearTimeout(roxiCue.current);
    setKind(INTRO_NONE);
    introClock.value = { kind: INTRO_NONE, s: 0, skip: 0 };
  }, []);

  const play = useCallback((k: IntroKind) => {
    kindRef.current = k;
    setKind(k);
    cancelAnimation(s);
    cancelAnimation(skip);
    s.value = 0;
    skip.value = 0;
    introClock.value = { kind: k, s: 0, skip: 0 };
    if (k === INTRO_NONE || k === INTRO_WAIT) return;
    const total = SHEETS[k].total;
    if (k === INTRO_FULL) {
      stopSound.current = cue('awaken');
      roxiCue.current = setTimeout(() => cue('roxi'), ROXI_CUE_S * MS);
    }
    s.value = withTiming(total, { duration: total * MS, easing: Easing.linear }, (done) => {
      if (done) runOnJS(end)();
    });
  }, [s, skip, end]);

  // At start: which film, and only once the home is ready to be filmed (AX-D080). Meanwhile the
  // launch screen's Guardian waits on black (the WAIT frame), exactly as the phone left it.
  useEffect(() => {
    let live = true;
    const decide = async () => {
      // A memory that cannot be read counts as seen: the short film, never the long one by mistake.
      const readSeen = async (): Promise<boolean> => {
        try {
          return (await readJson(KEYS.intro, { seenFull: false })).seenFull;
        } catch {
          return true;
        }
      };
      const hold = new Promise<void>((resolve) => {
        setTimeout(resolve, HOLD_AT_LEAST_MS);
      });
      const [seenFull] = await Promise.all([readSeen(), whenStageSettled(STAGE_WAIT_MS), hold]);
      if (live) play(introKindFor({ enabled, reducedMotion, seenFull }));
    };
    void decide();
    return () => {
      live = false;
    };
    // The start decides once; "Ver la introducción" asks again through onIntro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => onIntro(play), [play]);

  useAnimatedReaction(() => [s.value, skip.value], ([sec, sk]) => {
    if (introClock.value.kind === INTRO_NONE) return;
    introClock.value = { kind: introClock.value.kind, s: sec, skip: sk };
  });

  const skipNow = useCallback(() => {
    if (kindRef.current === INTRO_NONE || kindRef.current === INTRO_WAIT) return;
    stopSound.current();
    if (roxiCue.current) clearTimeout(roxiCue.current);
    skip.value = withTiming(1, { duration: SKIP_S * MS }, (done) => {
      if (done) runOnJS(end)();
    });
  }, [skip, end]);

  // The launch Guardian: at the centre, the size the launch screen drew it, flying to the header's Guardian.
  const guardian = useAnimatedStyle(() => {
    const f = introFrame(introClock.value.kind, introClock.value.s, introClock.value.skip);
    const spot = guardianSpot.value;
    const toX = spot.size > 0 ? spot.x : width * HALF;
    const toY = spot.size > 0 ? spot.y : insets.top + 60;
    const toSize = spot.size > 0 ? spot.size : 64;
    const g = f.guardian;
    const size = LAUNCH_GUARDIAN + (toSize - LAUNCH_GUARDIAN) * g;
    const x = width * HALF + (toX - width * HALF) * g;
    const y = height * HALF + (toY - height * HALF) * g;
    return { opacity: f.guardianAlpha, width: size, height: size, transform: [{ translateX: x - size * HALF }, { translateY: y - size * HALF }] };
  });
  // On the way up the launch badge becomes the Guardian of the header: the badge fades as the bird comes out of it.
  const badge = useAnimatedStyle(() => ({ opacity: 1 - introFrame(introClock.value.kind, introClock.value.s, introClock.value.skip).guardian }));
  const bird = useAnimatedStyle(() => ({ opacity: introFrame(introClock.value.kind, introClock.value.s, introClock.value.skip).guardian }));
  // "Saltar" leaves as the header arrives, so it never sits on the bell and the profile button.
  const skipButton = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - introFrame(introClock.value.kind, introClock.value.s, introClock.value.skip).chrome * SKIP_GONE_BY) }));
  const barH = height * BAR_SHARE;
  const topBar = useAnimatedStyle(() => {
    const f = introFrame(introClock.value.kind, introClock.value.s, introClock.value.skip);
    return { transform: [{ translateY: -barH * (1 - f.bars) }] };
  });
  const bottomBar = useAnimatedStyle(() => {
    const f = introFrame(introClock.value.kind, introClock.value.s, introClock.value.skip);
    return { transform: [{ translateY: barH * (1 - f.bars) }] };
  });

  if (kind === INTRO_NONE) return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={StyleSheet.absoluteFill} onPress={skipNow} accessibilityRole="button" accessibilityLabel="Saltar la introducción" accessibilityHint="Toca para ir al inicio" />
      <Animated.View pointerEvents="none" style={[styles.bar, { top: 0, height: barH }, topBar]} />
      <Animated.View pointerEvents="none" style={[styles.bar, { bottom: 0, height: barH }, bottomBar]} />
      <Animated.View pointerEvents="none" style={[styles.guardian, guardian]}>
        <Animated.Image source={require('../../assets/splash-icon.png')} style={[styles.layer, badge]} resizeMode="contain" />
        <Animated.Image source={GUARDIAN.whole} style={[styles.layer, bird]} resizeMode="contain" />
      </Animated.View>
      {kind === INTRO_WAIT ? null : (
        <Animated.View style={[styles.skip, { top: insets.top + space[2] }, skipButton]}>
          <Pressable onPress={skipNow} hitSlop={12} accessibilityRole="button" accessibilityLabel="Saltar" style={styles.skipTarget}>
            <T variant="label" tone="secondary">Saltar</T>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, backgroundColor: '#000' },
  guardian: { position: 'absolute', left: 0, top: 0 },
  layer: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  skip: { position: 'absolute', right: space[4] },
  skipTarget: { minHeight: 48, minWidth: 64, alignItems: 'center', justifyContent: 'center' },
});
