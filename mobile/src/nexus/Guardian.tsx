/* eslint-disable ts-patterns/no-magic-numbers -- a geometry table: the Guardian's shoulder pivots in its 840 px drawing frame and the beat of its wings */
import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { GUARDIAN } from './art';

/** Where each wing joins the body, as a share of the 840 px frame the website's parts share. */
const PIVOT_L = '37% 38%';
const PIVOT_R = '63% 38%';
/** A slow breath of the wings, then a fuller beat. */
const REST_DEG = 2.2;
const BEAT_DEG = 7;
const BREATH_MS = 2600;
const BEAT_MS = 520;
const BOB_PX = 1.5;

/**
 * The original black-and-gold Guardian (the website's own parts,
 * platform/public/first-light/guardian2-*), alive: its wings breathe and now
 * and then beat once, its body rises with them. Never redrawn, never replaced
 * by another mark (owner's directive, chapter 02).
 */
export function Guardian({ size, still = false }: { size: number; still?: boolean }) {
  const wing = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    const breath = withSequence(
      withTiming(REST_DEG, { duration: BREATH_MS, easing: Easing.inOut(Easing.sin) }),
      withTiming(-REST_DEG, { duration: BREATH_MS, easing: Easing.inOut(Easing.sin) }),
      withTiming(REST_DEG, { duration: BREATH_MS, easing: Easing.inOut(Easing.sin) }),
      withTiming(-BEAT_DEG, { duration: BEAT_MS, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: BREATH_MS, easing: Easing.inOut(Easing.sin) }),
    );
    wing.value = withRepeat(breath, -1, false);
  }, [still, wing]);
  const left = useAnimatedStyle(() => ({ transform: [{ rotate: `${wing.value}deg` }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ rotate: `${-wing.value}deg` }] }));
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: (wing.value / BEAT_DEG) * BOB_PX }] }));
  const layer = [StyleSheet.absoluteFill, { width: size, height: size }];
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.Image source={GUARDIAN.wingL} style={[layer, { transformOrigin: PIVOT_L }, left]} resizeMode="contain" />
      <Animated.Image source={GUARDIAN.wingR} style={[layer, { transformOrigin: PIVOT_R }, right]} resizeMode="contain" />
      <Animated.View style={[layer, body]}>
        <Image source={GUARDIAN.tail} style={layer} resizeMode="contain" />
        <Image source={GUARDIAN.body} style={layer} resizeMode="contain" />
      </Animated.View>
    </View>
  );
}
