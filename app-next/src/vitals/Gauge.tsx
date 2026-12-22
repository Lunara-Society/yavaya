import { useEffect, type RefObject } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { failed } from '../alerts/health';
import { angleOf, CASE, createDialScene, type DialLook, type DialScene, type Tone } from '../engine/dialScene';
import { Stage3D } from '../engine/Stage3D';
import { tick, useStill } from '../hub/feel';
import { ink } from '../hub/material';
import { useTilt } from '../hub/senses';
import { useScene } from '../hub/useScene';

/**
 * The brass instrument, with what is written on it: the numbers around its face and, in the gap where the scale is open, what
 * was measured and what that means. It never leaves the page: a reading, a minute that goes by and an old one are all told by it.
 */
export type Mark = { part: number; text: string };
type Props = {
  look: DialLook;
  marks: readonly Mark[];
  /** Where the hands point, 0 to 1. Null: at rest. */
  upper: number | null;
  lower?: number | null;
  big?: string;
  /** Under it, in a word. */
  word?: string;
  tone?: Tone | null;
  /** What it shows, for whoever does not see it. */
  label: string;
};

const PAGE = 18;
/** Never so tall that what has to be done is not seen under it. */
const WIDE = 0.9;
const OF_SCREEN = 0.42;
const TALLEST = 380;
/** On a short phone the words need more of the screen than the instrument. */
const SHORT = { screen: 700, part: 0.37 };

/** Words may not be told apart by their colour alone, and never are: the word itself says it. */
export const TONES: Record<Tone, string> = { [-1]: '#9CC2F4', 0: '#86D6BA', 1: '#EFC97F', 2: '#F5AA7C', 3: '#F59A90', 4: ink.title };

export const useGaugeHeight = (): number => { const { width, height } = useWindowDimensions(); return Math.round(Math.min(TALLEST, width * WIDE, height * (height < SHORT.screen ? SHORT.part : OF_SCREEN))); };

export function Gauge({ look, marks, upper, lower = null, big = '', word = '', tone = null, label }: Props) {
  const { width } = useWindowDimensions();
  const height = useGaugeHeight();
  const still = useStill();
  useTilt(true);
  const key = JSON.stringify(look);
  const { scene, make, stir } = useScene(createDialScene, (made) => { made.face(look); made.point(upper, lower); }, [key, upper, lower]);
  useTicks(scene, look, upper, still);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.window, { width, height }]}>
      <Stage3D make={make} scene={scene} active still={still} stir={stir} onFail={(error) => failed(error, 'dial')} fallback={<Flat look={look} upper={upper} lower={lower} size={height} />} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {marks.map(({ part, text }) => <Numeral key={text} text={text} at={spot(part, CASE.numbers, width, height)} size={height} />)}
        <View style={[styles.told, { top: height * GAP.big, width: height * GAP.wide, left: width / 2 - (height * GAP.wide) / 2 }]}>
          <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1} style={[styles.big, { fontSize: height * GAP.type, lineHeight: height * GAP.line }]}>{big}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1} style={[styles.word, { fontSize: height * GAP.word, lineHeight: height * GAP.wordLine, color: tone === null ? ink.soft : TONES[tone] }]}>{word}</Text>
        </View>
      </View>
    </View>
  );
}

/** Where the scale is open, in heights of the picture: what is read from afar. */
const GAP = { big: 0.708, wide: 0.56, type: 0.106, line: 0.126, word: 0.046, wordLine: 0.06 };
const spot = (part: number, radius: number, width: number, height: number) => { const angle = angleOf(part); return { x: width / 2 + Math.sin(angle) * radius * height, y: height / 2 - Math.cos(angle) * radius * height }; };
const NUMERAL = { wide: 44, high: 20, type: 0.041, least: 12 };
function Numeral({ text, at, size }: { text: string; at: { x: number; y: number }; size: number }) {
  return <Text maxFontSizeMultiplier={1} style={[styles.numeral, { left: at.x - NUMERAL.wide / 2, top: at.y - NUMERAL.high / 2, fontSize: Math.max(NUMERAL.least, size * NUMERAL.type) }]}>{text}</Text>;
}

const LOOKS_MS = 45;
const SWINGS_MS = 1700;
/** Each small mark the hand passes is felt, as on something with wheels inside. */
function useTicks(scene: RefObject<DialScene | null>, { marks, between }: DialLook, upper: number | null, still: boolean): void {
  useEffect(() => {
    if (still) return undefined;
    const mark = () => Math.floor((scene.current?.at() ?? 0) * marks * between);
    let last = mark();
    const watch = setInterval(() => { const now = mark(); if (now !== last) tick(); last = now; }, LOOKS_MS);
    const end = setTimeout(() => clearInterval(watch), SWINGS_MS);
    return () => { clearInterval(watch); clearTimeout(end); };
  }, [between, marks, scene, still, upper]);
}

/** For a phone that cannot draw it: the same face, flat. */
const INLAY: Record<Tone, string> = { [-1]: '#2F5C9E', 0: '#1C7A60', 1: '#B9832B', 2: '#B5502A', 3: '#8A2323', 4: '#6B5530' };
const HUNDRED = 100;
const arc = (from: number, to: number, r: number): string => {
  const end = (part: number) => { const angle = angleOf(part); return `${(HUNDRED / 2 + Math.sin(angle) * r).toFixed(2)} ${(HUNDRED / 2 - Math.cos(angle) * r).toFixed(2)}`; };
  return `M${end(from)}A${r} ${r} 0 ${Math.abs(angleOf(to) - angleOf(from)) > Math.PI ? 1 : 0} 1 ${end(to)}`;
};
const FLAT = { rim: 45, outer: 36, inner: 21.7, long: 32, short: 19 };
function Flat({ look, upper, lower, size }: { look: DialLook; upper: number | null; lower: number | null; size: number }) {
  const ring = (stretches: DialLook['outer'], r: number, wide: number) => stretches.map(({ to, tone }, i) => <Path key={`${r} ${to}`} d={arc(stretches[i - 1]?.to ?? 0, to, r)} stroke={INLAY[tone]} strokeWidth={wide} fill="none" />);
  const hand = (part: number | null, reach: number, tint: string) => {
    if (part === null) return null;
    const angle = angleOf(part);
    return <Line x1={HUNDRED / 2} y1={HUNDRED / 2} x2={HUNDRED / 2 + Math.sin(angle) * reach} y2={HUNDRED / 2 - Math.cos(angle) * reach} stroke={tint} strokeWidth={1.8} strokeLinecap="round" />;
  };
  return (
    <View style={styles.flat}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={FLAT.rim} fill="#0A0C12" stroke={ink.gold} strokeWidth={1.4} />
        {ring(look.outer, FLAT.outer, 2.6)}
        {look.inner ? ring(look.inner, FLAT.inner, 1.8) : null}
        {look.inner ? hand(lower, FLAT.short, '#D5DAE2') : null}
        {hand(upper, FLAT.long, ink.gold)}
        <Circle cx={50} cy={50} r={3} fill={ink.gold} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  window: { marginHorizontal: -PAGE, alignItems: 'center' },
  flat: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  numeral: { position: 'absolute', width: NUMERAL.wide, textAlign: 'center', lineHeight: NUMERAL.high, color: 'rgba(245,228,193,0.86)', fontFamily: 'serif' },
  told: { position: 'absolute', alignItems: 'center' },
  big: { width: '100%', textAlign: 'center', color: ink.title, fontWeight: '300', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  word: { width: '100%', textAlign: 'center', fontWeight: '600', letterSpacing: 0.3 },
});
