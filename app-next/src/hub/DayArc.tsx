import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { ink } from './material';

/**
 * A day drawn as the sun's path, from five in the morning to eleven at night: what already passed is
 * lit gold, and each thing to do is a notch on it. One look says how the day is going.
 */
export type Notch = { key: string; minutes: number; state: 'done' | 'late' | 'coming' };

const FROM = 5 * 60;
const TO = 23 * 60;
const HEIGHT = 132;
const EDGE = 16;
const FOOT = 18;
const NOTCH = 11;
const TINT = { done: '#F0D08C', late: '#E2705A', coming: 'rgba(240,222,184,0.55)' } as const;
const STEPS = 48;

export function DayArc({ width, now, notches }: { width: number; now: number; notches: readonly Notch[] }) {
  const arc = useMemo(() => {
    const half = width / 2 - EDGE;
    const rise = HEIGHT - FOOT - NOTCH - 6;
    const part = (minutes: number) => Math.max(0, Math.min(1, (minutes - FROM) / (TO - FROM)));
    const at = (minutes: number) => {
      const angle = Math.PI * (1 - part(minutes));
      const x = width / 2 + Math.cos(angle) * half;
      const y = HEIGHT - FOOT - Math.sin(angle) * rise;
      // Which way is out from the arc here, so a notch crosses it squarely.
      const nx = Math.cos(angle) / half;
      const ny = -Math.sin(angle) / rise;
      const long = Math.hypot(nx, ny);
      return { x, y, nx: nx / long, ny: ny / long };
    };
    const path = (from: number, to: number) => Array.from({ length: STEPS + 1 }, (_, i) => at(from + ((to - from) * i) / STEPS)).map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
    return { at, path };
  }, [width]);
  const mark = (minutes: number, long: number) => { const p = arc.at(minutes); return { x1: p.x - p.nx * long, y1: p.y - p.ny * long, x2: p.x + p.nx * long, y2: p.y + p.ny * long }; };
  const passed = Math.max(FROM, Math.min(TO, now));
  return (
    <View style={styles.window} accessible={false}>
      <Svg width={width} height={HEIGHT}>
        <Defs>
          <LinearGradient id="lit" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#8E6A32" /><Stop offset="1" stopColor="#F6DDA4" /></LinearGradient>
        </Defs>
        <Line x1={EDGE - 8} y1={HEIGHT - FOOT} x2={width - EDGE + 8} y2={HEIGHT - FOOT} stroke={ink.line} strokeWidth={1} />
        <Path d={arc.path(FROM, TO)} stroke="rgba(233,207,150,0.20)" strokeWidth={2} fill="none" />
        {now > FROM ? <Path d={arc.path(FROM, passed)} stroke="url(#lit)" strokeWidth={3} fill="none" strokeLinecap="round" /> : null}
        {notches.map((notch) => <Line key={notch.key} {...mark(notch.minutes, NOTCH)} stroke={TINT[notch.state]} strokeWidth={notch.state === 'coming' ? 2.5 : 4} strokeLinecap="round" />)}
        {now > FROM && now < TO ? <Line {...mark(now, 6)} stroke="#FFF3D6" strokeWidth={3} strokeLinecap="round" /> : null}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ window: { height: HEIGHT, marginHorizontal: -4 } });
