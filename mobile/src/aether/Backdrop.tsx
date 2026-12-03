import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Fill, Shader } from '@shopify/react-native-skia';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { FX } from '../render/effects';
import { rgb01 } from '../design/tokens';
import { useQuality } from '../performance/Quality';
import { sceneArt } from './assets';
import { SPARKLE_BY_TIER, useSceneClock } from './ui';

/** The slow push-in of a hero picture: one way in 22 s, then back. */
const KEN_BURNS_MS = 22000;
const KB_SCALE_FROM = 1.04;
const KB_SCALE_RANGE = 0.12;
const KB_DRIFT_X = 10;
const KB_DRIFT_Y = -14;
/** Over art the ribbons are a little quieter than over the plain night. */
const RIBBONS_OVER_ART = 0.85;
const RIBBONS_ALONE = 1;
const SEED_SPREAD = 13.7;

/**
 * A scene's living background, in ONE Skia canvas (the GPU-context budget,
 * REFERENCE_MATRIX §5): its hero art with a slow Ken Burns push-in, flowing
 * light ribbons tinted with the scene's colour (AETHER_RIBBONS_SKSL) and
 * rising sparkles (AETHER_SPARKLE_SKSL). Without art the ribbons shader paints
 * a deep tinted night of its own. Low tier: one still frame, no sparkles;
 * reduced motion: still; `active` false (scrolled away): paused.
 */
export function Backdrop({ scene, accent, width, height, active = true, scrim = 1, seed = 0 }: {
  scene: string;
  accent: string;
  width: number;
  height: number;
  active?: boolean;
  scrim?: number;
  seed?: number;
}) {
  const { tier, reducedMotion } = useQuality();
  const art = sceneArt(scene);
  const moving = active && !reducedMotion && tier !== 'low';
  const time = useSceneClock(moving);
  const kb = useSharedValue(0);
  const tint = rgb01(accent);
  const sparkle = SPARKLE_BY_TIER[tier];

  useEffect(() => {
    if (!moving || !art) {
      cancelAnimation(kb);
      return;
    }
    kb.value = withRepeat(withTiming(1, { duration: KEN_BURNS_MS, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(kb);
  }, [moving, art, kb]);

  const kenBurns = useAnimatedStyle(() => ({
    transform: [{ translateX: kb.value * KB_DRIFT_X }, { translateY: kb.value * KB_DRIFT_Y }, { scale: KB_SCALE_FROM + kb.value * KB_SCALE_RANGE }],
  }));
  const ribbons = useDerivedValue(() => ({
    size: [width, height],
    time: time.value,
    accent: tint,
    intensity: art ? RIBBONS_OVER_ART : RIBBONS_ALONE,
    base: art ? 0 : 1,
    scrim,
    seed: seed * SEED_SPREAD,
  }));
  const sparkles = useDerivedValue(() => ({ size: [width, height], time: time.value, accent: tint, density: sparkle }));

  return (
    <View style={[StyleSheet.absoluteFill, { width, height, overflow: 'hidden', backgroundColor: '#000' }]} pointerEvents="none">
      {art ? <Animated.Image source={art} style={[{ width, height }, kenBurns]} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
      {FX.ribbons ? (
        <Canvas style={[StyleSheet.absoluteFill, { width, height }]}>
          <Fill>
            <Shader source={FX.ribbons} uniforms={ribbons} />
          </Fill>
          {FX.sparkle && sparkle > 0 ? (
            <Fill>
              <Shader source={FX.sparkle} uniforms={sparkles} />
            </Fill>
          ) : null}
        </Canvas>
      ) : null}
    </View>
  );
}
