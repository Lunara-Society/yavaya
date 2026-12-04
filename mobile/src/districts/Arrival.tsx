/* eslint-disable ts-patterns/no-magic-numbers -- a choreography table: each number is a moment (0–1 of the arrival) or a depth in points */
import { useImage } from '@shopify/react-native-skia';
import { useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, { Easing, Extrapolation, interpolate, runOnJS, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { ReconstructCanvas } from '../render/Reconstruct';
import { useQuality } from '../performance/Quality';
import { useNav } from '../navigation/Navigator';
import { ROXI_ART } from '../nexus/art';
import { useSceneRole } from '../motion/sceneRole';

/**
 * Chapter 17, district reconstruction. The route is already open when this
 * runs (the Nexus opens it on the tap) and every control on the page works
 * from the first frame: this is only the picture of arriving. The scene
 * host grows the page out of the portal that was touched; here, in the same
 * movement, the portal's optical layers separate, its glass frame passes the
 * camera, the place is rebuilt on the GPU as geometry, the camera settles,
 * Roxi steps from the centre of the room to the corner where she waits as a
 * guide, and the district's information materializes line by line.
 *
 * It plays only on arrival from elsewhere (not when coming back to the page),
 * and reduced motion shows the finished page at once.
 */
const ARRIVE_MS = 1150;
/** The page is forced whole after this many arrival lengths. */
const SURE_AFTER = 2;

export type Arrival = { arrive: SharedValue<number>; settled: boolean };

export function useArrival(id: string): Arrival {
  const nav = useNav();
  const { reducedMotion } = useQuality();
  const onScreen = useSceneRole() === 'current';
  const [plays] = useState(() => onScreen && !reducedMotion && nav.state.direction === 'forward' && nav.top.name === 'district' && nav.top.id === id);
  const arrive = useSharedValue(plays ? 0 : 1);
  const [settled, setSettled] = useState(!plays);
  useEffect(() => {
    if (!plays) return undefined;
    arrive.value = withTiming(1, { duration: ARRIVE_MS, easing: Easing.bezier(0.22, 0, 0, 1) }, (done) => {
      if (done) runOnJS(setSettled)(true);
    });
    // Whatever happens to the animation, the page is whole shortly after: it never stays dark.
    const sure = setTimeout(() => {
      arrive.value = 1;
      setSettled(true);
    }, ARRIVE_MS * SURE_AFTER);
    return () => clearTimeout(sure);
  }, [plays, arrive]);
  return { arrive, settled };
}

/** The camera move on the scene itself: a slow dolly that settles as the place is rebuilt. */
export function useCameraStyle(arrive: SharedValue<number>) {
  return useAnimatedStyle(() => ({
    opacity: interpolate(arrive.value, [0.5, 0.92], [0, 1], Extrapolation.CLAMP),
    transform: [
      { scale: interpolate(arrive.value, [0, 1], [1.14, 1]) },
      { translateY: interpolate(arrive.value, [0, 1], [16, 0]) },
    ],
  }));
}

/** The layers that exist only while arriving; they unmount once the scene is whole. */
export function ArrivalLayers({ art, width, height, accent, arrival }: { art: ImageSourcePropType | undefined; width: number; height: number; accent: string; arrival: Arrival }) {
  const { arrive, settled } = arrival;
  const image = useImage(settled ? null : (art as number | undefined) ?? null);
  const build = useDerivedValue(() => interpolate(arrive.value, [0.08, 0.86], [0, 1], Extrapolation.CLAMP));
  const far = useAnimatedStyle(() => ({
    opacity: interpolate(arrive.value, [0, 0.25, 0.9], [0, 0.45, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(arrive.value, [0, 1], [1, 1.22]) }, { translateY: interpolate(arrive.value, [0, 1], [0, -22]) }],
  }));
  const frame = useAnimatedStyle(() => ({
    opacity: interpolate(arrive.value, [0, 0.12, 0.55], [0, 0.95, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(arrive.value, [0, 0.55], [0.6, 1.55], Extrapolation.CLAMP) }],
  }));
  const canvas = useAnimatedStyle(() => ({ opacity: interpolate(arrive.value, [0.82, 1], [1, 0], Extrapolation.CLAMP) }));
  if (settled) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {art ? <Animated.Image source={art} style={[{ position: 'absolute', width, height }, far]} resizeMode="cover" /> : null}
      <Animated.View style={[StyleSheet.absoluteFill, canvas]}>
        <ReconstructCanvas image={image} progress={build} technique="mesh" accent={accent} origin={[0.5, 0.55]} width={width} height={height} />
      </Animated.View>
      <Animated.View style={[styles.frame, { left: width * 0.18, right: width * 0.18, top: height * 0.2, bottom: height * 0.2, borderColor: accent, boxShadow: `0 0 24px ${accent}` }, frame]} />
    </View>
  );
}

/** A line of the district's information: it materializes at its moment of the arrival and is touchable throughout. */
export function Appear({ arrive, at, children }: { arrive: SharedValue<number>; at: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(arrive.value, [at, at + 0.22], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(arrive.value, [at, at + 0.22], [12, 0], Extrapolation.CLAMP) }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const ROXI_SHARE = 0.36;
const ROXI_FROM_SCALE = 1.5;

/**
 * Roxi, exactly as she is in the room, moves from the centre (where she
 * stood) to the top corner of the district, where she stays as its guide.
 * Touching her asks her about this district.
 */
export function ArrivalRoxi({ width, heroH, top, arrive, onPress, label }: { width: number; heroH: number; top: number; arrive: SharedValue<number>; onPress: () => void; label: string }) {
  const src = Image.resolveAssetSource(ROXI_ART);
  const h = heroH * ROXI_SHARE;
  const w = src?.width && src.height ? (h * src.width) / src.height : h * 0.5;
  const endX = width - w - 6;
  const endY = top;
  const fromX = width / 2 - w / 2;
  const fromY = heroH * 0.42;
  const style = useAnimatedStyle(() => {
    const p = interpolate(arrive.value, [0.15, 0.9], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: interpolate(arrive.value, [0.1, 0.3], [0, 1], Extrapolation.CLAMP),
      transform: [
        { translateX: fromX + (endX - fromX) * p },
        { translateY: fromY + (endY - fromY) * p },
        { scale: ROXI_FROM_SCALE + (1 - ROXI_FROM_SCALE) * p },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w, height: h }, style]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: w, height: h }}>
        <Image source={ROXI_ART} style={{ width: w, height: h }} resizeMode="contain" accessibilityIgnoresInvertColors />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', borderWidth: 2, borderRadius: 26 },
});
