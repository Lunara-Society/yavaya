import { useState } from 'react';
import { StyleSheet, type LayoutChangeEvent } from 'react-native';
import Animated, { interpolate, measure, useAnimatedRef, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/* eslint-disable ts-patterns/no-magic-numbers -- the sheen's look: where the room's light sits on screen and how a card catches it */
const HALF = 0.5;
/** The room's light hangs a third of the way down the screen; a card is brightest as it passes it. */
const LIGHT_AT = 0.66;
const LIGHT_SPREAD = 0.22;
/** A bell curve around the light: exp(-d² / (2σ²)), with 2σ² worked out once. */
const SPREAD_2 = LIGHT_SPREAD * LIGHT_SPREAD * (HALF ** -1);
/** Always a faint shine; at the light, a clear one. */
const BASE = 0.05;
const PEAK = 0.3;
/** The band crosses the card as the card crosses the screen, slanted like light through a window. */
const SWEEP = 0.9;
const SLANT = '-18deg';
const BAND = '55%';
/* eslint-enable ts-patterns/no-magic-numbers */

/**
 * The glass of a product card catching the room's light as it scrolls past
 * (AX-D073): a slanted band of light slides across the card as the card
 * travels up the screen, and grows brightest where the light hangs. It only
 * draws; touches pass through it. With motion reduced it stays a faint, still
 * shine.
 */
export function GlassSheen({ scrollY, screenH, tint, radius, still }: {
  scrollY: SharedValue<number>; screenH: number; tint: string; radius: number; still: boolean;
}) {
  const box = useAnimatedRef<Animated.View>();
  const [w, setW] = useState(0);
  const band = useAnimatedStyle(() => {
    // Read so the shine follows every scroll frame.
    const y = scrollY.value;
    const m = w > 0 && !still && y >= -screenH ? measure(box) : null;
    if (!m) return { opacity: BASE, transform: [{ translateX: 0 }, { rotate: SLANT }] };
    const up = 1 - (m.pageY + m.height * HALF) / screenH;
    const d = up - LIGHT_AT;
    const near = Math.exp(-(d * d) / SPREAD_2);
    const x = interpolate(up, [0, 1], [-w * SWEEP, w * SWEEP], 'clamp');
    return { opacity: BASE + PEAK * near, transform: [{ translateX: x }, { rotate: SLANT }] };
  });
  return (
    <Animated.View ref={box} pointerEvents="none" onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
      <Animated.View style={[styles.band, { width: BAND }, band]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={tint} stopOpacity={0} />
              <Stop offset="0.45" stopColor="#FFF6E2" stopOpacity={0.9} />
              <Stop offset="0.55" stopColor={tint} stopOpacity={0.7} />
              <Stop offset="1" stopColor={tint} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#sheen)" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Taller than the card and centred on it, so the slant never shows its ends.
  band: { position: 'absolute', top: '-50%', bottom: '-50%', left: '22%' },
});
