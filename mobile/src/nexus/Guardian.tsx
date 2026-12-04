/* eslint-disable ts-patterns/no-magic-numbers -- a geometry table: the Guardian's shoulder pivots in its 840 px drawing frame, and the size of its glow */
import { useImage } from '@shopify/react-native-skia';
import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { GUARDIAN } from './art';
import { MOTION, admit, onGuardian, type GuardianEvent, type Key } from './guardianMotion';
import { ReconstructCanvas } from '../render/Reconstruct';
import { useQuality } from '../performance/Quality';

/** Where each wing joins the body, as a share of the 840 px frame the website's parts share. */
const PIVOT_L = '37% 38%';
const PIVOT_R = '63% 38%';
/** The gold of its own drawing, for the charge it sends. */
const CHARGE = '#FAD26E';
const MATERIALIZE_MS = 900;
/** Each place wakes its Guardian once per run of the app, not every time the screen is shown again. */
const awoke = new Set<string>();

const EASE = Easing.inOut(Easing.sin);
function play(sv: SharedValue<number>, keys: readonly Key[]) {
  'worklet';
  const [first, ...rest] = keys;
  if (first && first[1] === 0) sv.value = first[0];
  const steps = (first && first[1] === 0 ? rest : keys).map(([v, ms]) => withTiming(v, { duration: ms, easing: EASE }));
  if (steps.length) sv.value = withSequence(...steps);
}

/**
 * The original black-and-gold Guardian (the website's own parts,
 * platform/public/first-light/guardian2-*), never redrawn and never replaced
 * by another mark (owner's directive, chapter 02). Chapter 20: it is still
 * until something happens. It reconstructs and unfolds its wings when it first
 * appears, beats once when an action succeeds, and sends gold toward Roxi when
 * she is summoned (guardianMotion.ts). A true 3D Guardian needs a rigged model
 * made from this drawing; until one exists the original parts move in 2D.
 */
export function Guardian({ size, still = false, place = 'top' }: { size: number; still?: boolean; place?: string }) {
  const { reducedMotion } = useQuality();
  const [awaking, setAwaking] = useState(() => !still && !reducedMotion && !awoke.has(place));
  const wing = useSharedValue(0);
  const lift = useSharedValue(0);
  const glow = useSharedValue(0);
  const built = useSharedValue(awaking ? 0 : 1);
  const last = useRef<Partial<Record<GuardianEvent, number>>>({});
  const whole = useImage(awaking ? GUARDIAN.whole : null);

  useEffect(() => {
    const run = (e: GuardianEvent) => {
      if (reducedMotion || !admit(e, last.current, Date.now())) return;
      play(wing, MOTION[e].wing);
      play(lift, MOTION[e].lift);
      play(glow, MOTION[e].glow);
    };
    if (awaking) {
      awoke.add(place);
      built.value = withTiming(1, { duration: MATERIALIZE_MS, easing: Easing.bezier(0.2, 0, 0, 1) }, (done) => {
        if (done) runOnJS(setAwaking)(false);
      });
      run('awaken');
    }
    return onGuardian(run);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const left = useAnimatedStyle(() => ({ transform: [{ rotate: `${wing.value}deg` }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ rotate: `${-wing.value}deg` }] }));
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));
  const parts = useAnimatedStyle(() => ({ opacity: interpolate(built.value, [0.7, 1], [0, 1], 'clamp'), transform: [{ translateY: lift.value }] }));
  const halo = useAnimatedStyle(() => ({ opacity: glow.value * 0.55, transform: [{ scale: 0.55 + glow.value * 0.5 }] }));
  const layer = [StyleSheet.absoluteFill, { width: size, height: size }];
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View pointerEvents="none" style={[styles.halo, { width: size, height: size, borderRadius: size / 2, boxShadow: `0 0 ${Math.round(size * 0.5)}px ${CHARGE}` }, halo]} />
      <Animated.View style={[layer, parts]}>
        <Animated.Image source={GUARDIAN.wingL} style={[layer, { transformOrigin: PIVOT_L }, left]} resizeMode="contain" />
        <Animated.Image source={GUARDIAN.wingR} style={[layer, { transformOrigin: PIVOT_R }, right]} resizeMode="contain" />
        <Animated.View style={[layer, body]}>
          <Image source={GUARDIAN.tail} style={layer} resizeMode="contain" />
          <Image source={GUARDIAN.body} style={layer} resizeMode="contain" />
        </Animated.View>
      </Animated.View>
      {awaking ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <ReconstructCanvas image={whole} progress={built} technique="light" accent={CHARGE} width={size} height={size} fit="contain" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  halo: { position: 'absolute', left: 0, top: 0, backgroundColor: 'rgba(250,210,110,0.25)' },
});
