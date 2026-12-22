import { useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as Words } from 'react-native-svg';
import { tick } from '../hub/feel';
import { ink } from '../hub/material';
import type { Item, Picture } from './chartFacts';
import type { Kind } from './vitalsFacts';

/**
 * How it goes, seen at once: gold on black, with a dashed line where it begins to be too much. A finger along it finds each
 * day; the words of the one it is on are written above, by the page.
 */
type Props = { picture: Picture; kind: Kind; height: number; /** Without days or lines: only its shape. */ bare?: boolean; chosen?: string | null; onChoose?: (item: Item) => void };

const FOOT = 24;
const TOP = 8;
/** Where the numbers of the lines are written: no bar is ever over them. */
const GUTTER = 32;
/** Bars are never fat, however few they are. */
const BAR = { most: 12, least: 3, part: 0.56 };
const DOT = 4.5;
const DOT_SMALL = 3.5;
const RING = 2;
const SURFACE = '#0B0D13';
const DASH = '6 4';
const LABEL = 11;
/** Half the width of "23 nov": the first date is never cut by the edge. */
const HALF_DATE = 20;
const FACE = 'sans-serif';
const MUTED = 'rgba(226,231,242,0.62)';
const REST = 'rgba(221,187,121,0.86)';
const LIT = '#FFF0CC';

export function Chart({ picture, kind, height, bare = false, chosen = null, onChoose }: Props) {
  const [width, setWidth] = useState(0);
  const { items, ticks, slots, low, high, limits } = picture;
  const foot = bare ? 0 : FOOT;
  const y = (n: number) => TOP + (1 - (n - low) / (high - low)) * (height - TOP * 2 - foot);
  const inner = bare ? width : width - GUTTER;
  const thick = Math.max(BAR.least, Math.min(BAR.most, (inner / slots) * BAR.part));
  const find = (event: GestureResponderEvent) => {
    const at = event.nativeEvent.locationX / inner;
    const near = items.reduce<Item | null>((best, item) => (!best || Math.abs(item.x - at) < Math.abs(best.x - at) ? item : best), null);
    if (near && near.key !== chosen) { tick(); onChoose?.(near); }
  };
  const touch = onChoose ? { onStartShouldSetResponder: () => true, onMoveShouldSetResponder: () => true, onResponderGrant: find, onResponderMove: find } : {};
  return (
    <View {...touch} style={{ height }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} accessible={false} importantForAccessibility="no-hide-descendants">
      {width ? (
        <Svg width={width} height={height} pointerEvents="none">
          {bare ? null : <Line x1={0} x2={width} y1={height - foot} y2={height - foot} stroke="rgba(233,207,150,0.22)" strokeWidth={1} />}
          {bare ? null : ticks.map(({ x, text }) => <Words key={`${x}`} x={Math.max(HALF_DATE, x * inner)} y={height - 6} fill={MUTED} fontSize={LABEL} fontFamily={FACE} textAnchor="middle">{text}</Words>)}
          {limits.map(({ at }) => (
            <G key={at}>
              <Line x1={0} x2={inner} y1={y(at)} y2={y(at)} stroke={MUTED} strokeWidth={bare ? 1 : 1.5} strokeDasharray={DASH} opacity={bare ? 0.45 : 0.8} />
              {bare ? null : <Words x={width} y={y(at) + LABEL / 3} fill={MUTED} fontSize={LABEL} fontFamily={FACE} textAnchor="end">{String(at)}</Words>}
            </G>
          ))}
          {items.map((item) => <Mark key={item.key} item={item} x={item.x * inner} y={y} thick={thick} small={bare} line={kind === 'pressure'} lit={item.key === chosen} />)}
        </Svg>
      ) : null}
    </View>
  );
}

function Mark({ item: { measure }, x, y, thick, small, line, lit }: { item: Item; x: number; y: (n: number) => number; thick: number; small: boolean; line: boolean; lit: boolean }) {
  const tint = lit ? LIT : REST;
  if (line && measure.lower !== undefined) {
    const [top, bottom] = [y(measure.upper), y(measure.lower)];
    return <Rect x={x - thick / 2} y={top} width={thick} height={Math.max(thick, bottom - top)} rx={Math.min(4, thick / 2)} fill={tint} />;
  }
  const r = small ? DOT_SMALL : DOT;
  // Sugar after a meal is another thing than sugar before one: it is told by its shape.
  const hollow = measure.when === 'after';
  return <Circle cx={x} cy={y(measure.upper)} r={hollow ? r - RING / 2 : r} fill={hollow ? SURFACE : tint} stroke={hollow ? tint : SURFACE} strokeWidth={RING} />;
}
