import type { RefObject } from 'react';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop, Text as Written } from 'react-native-svg';
import { LETTERS as W } from '../words/letters';
import { fitted, type Stroke } from './shapes';
import { PEN } from './Stone';

/** Their name as they wrote it, in gold on black stone, as a picture for whoever they want to show it to. */
export const SIGNED = { width: 1080, height: 1080 } as const;
const SIDE = SIGNED.width * 0.86;
/** The stone in the picture, for its width. */
const TALL = 0.68;
const CORNER = 54;
const GOLD: ReadonlyArray<readonly [at: number, colour: string]> = [[0, '#FFF1C9'], [0.3, '#E9C57F'], [0.62, '#C08F45'], [1, '#F0D296']];

export function Signed({ drawing, strokes }: { drawing: RefObject<Svg | null>; strokes: readonly Stroke[] }) {
  const [left, top] = [(SIGNED.width - SIDE) / 2, 150];
  const { strokes: own, by } = fitted(strokes, TALL);
  const tall = TALL;
  const path = own.map((stroke) => stroke.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${(left + x * SIDE).toFixed(1)} ${(top + (tall - y) * SIDE).toFixed(1)}`).join('')).join('');
  const line = PEN * 2 * SIDE * by;
  return (
    <Svg ref={drawing} width={SIGNED.width} height={SIGNED.height} viewBox={`0 0 ${SIGNED.width} ${SIGNED.height}`}>
      <Defs>
        <LinearGradient id="gold" x1="0" y1="0" x2="0.35" y2="1">{GOLD.map(([at, colour]) => <Stop key={at} offset={at} stopColor={colour} />)}</LinearGradient>
        <LinearGradient id="stone" x1="0" y1="0" x2="1" y2="1"><Stop offset={0} stopColor="#2A2924" /><Stop offset={0.42} stopColor="#1A1B1D" /><Stop offset={0.43} stopColor="#121417" /><Stop offset={1} stopColor="#0C0E12" /></LinearGradient>
        <LinearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><Stop offset={0} stopColor="#8D7F63" /><Stop offset={0.5} stopColor="#26272B" /><Stop offset={1} stopColor="#34404C" /></LinearGradient>
      </Defs>
      <Rect width={SIGNED.width} height={SIGNED.height} fill="#04060A" />
      <Rect x={left} y={top} width={SIDE} height={tall * SIDE} rx={CORNER} fill="url(#stone)" stroke="url(#rim)" strokeWidth={5} />
      <G fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Path d={path} stroke="#000000" strokeOpacity={0.55} strokeWidth={line + 14} transform="translate(5 8)" />
        <Path d={path} stroke="#6B4A1C" strokeWidth={line + 4} />
        <Path d={path} stroke="url(#gold)" strokeWidth={line - 3} />
        <Path d={path} stroke="#FFF8E2" strokeOpacity={0.62} strokeWidth={line * 0.2} transform={`translate(${-line * 0.16} ${-line * 0.2})`} />
      </G>
      <Written x={SIGNED.width / 2} y={top + tall * SIDE + (SIGNED.height - top - tall * SIDE) * 0.62} fill="#F5E4C1" fontSize={60} fontFamily="serif" textAnchor="middle">{W.shared}</Written>
    </Svg>
  );
}
