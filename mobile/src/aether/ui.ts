/* eslint-disable ts-patterns/no-magic-numbers -- a design-token table: the rebuilt interface's measures and colours, each named once here (as in design/tokens.ts) */
import { useEffect } from 'react';
import { Easing, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';

/**
 * The rebuilt Aether interface's tokens (the owner's reference GIFs:
 * REFERENCE_MATRIX §2, §6, §8, §9). Pitch black, the logo's gold, glass with
 * a lit edge, and rich light. Pure values plus one clock hook.
 */

/** The logo's gold, measured (REFERENCE_MATRIX §10): highlight, body, shadow. */
export const GOLD = {
  light: '#FAE172',
  mid: '#F0920C',
  deep: '#973D05',
  /** Words set in gold on black (≥ 7:1). */
  ink: '#F6C760',
  soft: 'rgba(240,146,12,0.16)',
} as const;

export const INK = {
  text: '#F3F1EC',
  secondary: 'rgba(243,241,236,0.72)',
  tertiary: 'rgba(243,241,236,0.5)',
  badge: '#FF3B4E',
} as const;

/** Glass: a dark translucent body, a thin gold edge, a lit top rim. Views only (no GPU canvas per item). */
export const GLASS = {
  fill: 'rgba(14,12,10,0.62)',
  fillStrong: 'rgba(10,9,8,0.86)',
  edge: 'rgba(250,225,114,0.20)',
  edgeLit: 'rgba(250,210,110,0.85)',
  rim: 'rgba(255,255,255,0.10)',
  scrim: 'rgba(0,0,0,0.62)',
} as const;

export const SIZE = {
  topBar: 56,
  bottomBar: 68,
  bottomGap: 10,
  barSide: 14,
  publishOrb: 56,
  radius: 22,
  radiusSmall: 14,
  /** Room the floating bar needs under scrolling content. */
  bottomSpace: 104,
} as const;

/**
 * The references' type: a huge thin title (Geist Light), a spaced line of
 * topics, gold section heads, and the bar's names at the 12 px floor.
 */
export const TYPE = {
  hero: { fontFamily: 'Geist_300Light', fontSize: 52, lineHeight: 58, letterSpacing: -1.2 },
  heroSmall: { fontFamily: 'Geist_300Light', fontSize: 40, lineHeight: 46, letterSpacing: -0.9 },
  topics: { fontFamily: 'Geist_400Regular', fontSize: 15, lineHeight: 22, letterSpacing: 0.4 },
  greeting: { fontFamily: 'Geist_300Light', fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
  section: { fontFamily: 'Cinzel_700Bold', fontSize: 14, lineHeight: 18, letterSpacing: 2.2 },
  cardTitle: { fontFamily: 'Geist_500Medium', fontSize: 15, lineHeight: 20, letterSpacing: 0 },
  barLabel: { fontSize: 12, lineHeight: 14, letterSpacing: 0.2 },
} as const;

/** Text glow: light that seems to come from the words. */
export const textGlow = (hex: string, radius = 18) => ({ textShadowColor: hex, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: radius });

/** "#RRGGBB" with an alpha (0..1) as rgba(), for glows and tints. */
export function alpha(hex: string, a: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${a})`;
}

/** A soft outer glow (boxShadow: iOS, Android on the new architecture, web). */
export const glow = (hex: string, strength = 0.55, radius = 22): string => `0 0 ${radius}px ${alpha(hex, strength)}`;

/** Sparkle density per device tier: none on the light tier. */
export const SPARKLE_BY_TIER: Record<'low' | 'mid' | 'high', number> = { low: 0, mid: 0.8, high: 1 };

/** The standard curve: quick to begin, long to settle (design/tokens easing.standard). */
export const EASE = Easing.bezier(0.2, 0, 0, 1);

/** The frozen time a still scene draws (low tier, reduced motion, off-screen). */
export const STILL_TIME = 7.3;

/**
 * Seconds since the scene started, advanced on the UI thread only while
 * `active`; paused, it keeps its last value so the frame does not jump.
 */
export function useSceneClock(active: boolean): SharedValue<number> {
  const time = useSharedValue(STILL_TIME);
  const base = useSharedValue(-1);
  const cb = useFrameCallback((frame) => {
    if (base.value < 0) base.value = frame.timeSinceFirstFrame / 1000 - time.value;
    time.value = frame.timeSinceFirstFrame / 1000 - base.value;
  }, false);
  useEffect(() => {
    base.value = -1;
    cb.setActive(active);
  }, [active, cb, base]);
  return time;
}
