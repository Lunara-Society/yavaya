import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { useStill } from '../hub/feel';
import { ink, words } from '../hub/material';
import { TRICK as W } from '../words/trick';

/**
 * An instrument, like the ones on a boiler: a dial of dark enamel in a gold rim, and a needle with weight that goes to how
 * much a message looks like a trick, a little past it, and rests.
 */
const VIEW = { width: 300, height: 176 };
const CENTER = { x: 150, y: 150 };
const RIM = 138;
const FROM = -78;
const TO = 78;
const HALF = 180;
const MARKS = 41;
const EVERY = 5;
const NEEDLE = 104;
const SWING = { stiffness: 46, damping: 7.5, mass: 1, useNativeDriver: true } as const;
const LANDS = { stiffness: 200, damping: 30, mass: 1, useNativeDriver: true } as const;

const at = (degrees: number, away: number) => { const angle = (degrees * Math.PI) / 180; return { x: CENTER.x + Math.sin(angle) * away, y: CENTER.y - Math.cos(angle) * away }; };
const arc = (from: number, to: number, away: number) => { const [a, b] = [at(from, away), at(to, away)]; return `M${a.x} ${a.y}A${away} ${away} 0 ${to - from > HALF ? 1 : 0} 1 ${b.x} ${b.y}`; };
const MARK_LINES = Array.from({ length: MARKS }, (_, i) => {
  const part = i / (MARKS - 1);
  const degrees = FROM + (TO - FROM) * part;
  const long = i % EVERY === 0;
  return { key: i, a: at(degrees, RIM - 14), b: at(degrees, RIM - (long ? 30 : 22)), long, hot: part > 0.62 };
});

export function Gauge({ part, level, width }: { /** From 0, calm, to 1, a trick. */ part: number; level: string; width: number }) {
  const still = useStill();
  const needle = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return needle.setValue(part);
    Animated.spring(needle, { toValue: part, ...(part > 0 ? SWING : LANDS) }).start();
  }, [needle, part, still]);
  const height = (width * VIEW.height) / VIEW.width;
  const scale = width / VIEW.width;
  const turn = needle.interpolate({ inputRange: [0, 1], outputRange: [`${FROM}deg`, `${TO}deg`], extrapolate: 'extend' });
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={W.gauge(level)} style={{ width, alignSelf: 'center' }}>
      <View style={{ width, height }}>
        <Svg width={width} height={height} viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FFF0C9" /><Stop offset="0.3" stopColor="#D2A85A" /><Stop offset="0.62" stopColor="#7A5522" /><Stop offset="1" stopColor="#E7C684" /></LinearGradient>
            <RadialGradient id="enamel" cx="42%" cy="30%" r="80%"><Stop offset="0" stopColor="#262C38" /><Stop offset="0.6" stopColor="#10141C" /><Stop offset="1" stopColor="#07090D" /></RadialGradient>
          </Defs>
          <Path d={`${arc(-96, 96, RIM)}Z`} fill="url(#enamel)" stroke="url(#rim)" strokeWidth={6} strokeLinejoin="round" />
          <Path d={arc(-92, 92, RIM - 5)} stroke="rgba(0,0,0,0.7)" strokeWidth={3} fill="none" />
          <Path d={arc(FROM, 18, RIM - 14)} stroke="rgba(221,187,121,0.5)" strokeWidth={2} fill="none" />
          <Path d={arc(20, TO, RIM - 14)} stroke="#D9674E" strokeWidth={5} strokeLinecap="round" fill="none" />
          {MARK_LINES.map(({ key, a, b, long, hot }) => <Line key={key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={hot ? '#F0A08C' : ink.gold} strokeOpacity={long ? 0.95 : 0.5} strokeWidth={long ? 2 : 1.2} />)}
        </Svg>
        {/* Its shadow falls below and to the right: the lamp is up on the left. */}
        {[{ key: 'shadow', dx: 4, dy: 7, tint: 'rgba(0,0,0,0.55)' }, { key: 'needle', dx: 0, dy: 0, tint: null }].map(({ key, dx, dy, tint }) => (
          <Animated.View key={key} pointerEvents="none" style={[styles.arm, { left: (CENTER.x - 10 + dx) * scale, top: (CENTER.y - NEEDLE + dy) * scale, width: 20 * scale, height: NEEDLE * scale, transform: [{ rotate: turn }] }]}>
            <Svg width={20 * scale} height={NEEDLE * scale} viewBox={`0 0 20 ${NEEDLE}`}>
              <Path d={`M10 0L4.500 ${NEEDLE}H10Z`} fill={tint ?? '#F8E2AE'} />
              <Path d={`M10 0L15.500 ${NEEDLE}H10Z`} fill={tint ?? '#A97B34'} />
            </Svg>
          </Animated.View>
        ))}
        <Svg width={width} height={height} viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Circle cx={CENTER.x + 2} cy={CENTER.y + 4} r={14} fill="rgba(0,0,0,0.5)" />
          <Circle cx={CENTER.x} cy={CENTER.y} r={13} fill="url(#rim2)" stroke="#5F4319" strokeWidth={1} />
          <Defs><RadialGradient id="rim2" cx="36%" cy="30%" r="78%"><Stop offset="0" stopColor="#FFF0C9" /><Stop offset="0.45" stopColor="#D2A85A" /><Stop offset="1" stopColor="#6B4A1C" /></RadialGradient></Defs>
        </Svg>
      </View>
      <View style={styles.names}><Text style={words.label}>{W.calm}</Text><Text style={[words.label, { color: ink.ember }]}>{W.trick}</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  arm: { position: 'absolute', transformOrigin: 'bottom' },
  names: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6 },
});
