import { useMemo, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { press } from '../hub/feel';
import { Dial, Field, Gold, Note, Quiet, Room, Switch } from '../hub/kit';
import { gold, ink, obsidian, words } from '../hub/material';
import { whatsapp } from '../hub/outside';
import { useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { useLocal } from '../local/store';
import { TRIP as W } from '../words/districts';
import { amountOf, money } from './moneyFacts';
import { shareTrip } from './tripFacts';

/** "Repartir el viaje": a car from above; each seat that is touched is one more to share the petrol with. */
type Form = { km: number; perGallon: number; gallon: string; extra: string; seats: boolean[]; driverPays: boolean };
/** Where each passenger sits, as a share of the car's width and height. The driver is in front, on the left. */
const SEATS = [{ x: 0.665, y: 0.4 }, { x: 0.31, y: 0.63 }, { x: 0.5, y: 0.63 }, { x: 0.69, y: 0.63 }] as const;
const EMPTY: Form = { km: 50, perGallon: 40, gallon: '', extra: '', seats: SEATS.map(() => false), driverPays: true };
const SHAPE = { width: 200, height: 420 };

export function Trip({ onBack, open }: ToolProps) {
  const { width } = useWindowDimensions();
  const [town] = useTown();
  const currency = town?.currency ?? 'USD';
  const [form, setForm] = useLocal<Form>('viaje', EMPTY);
  const change = (part: Partial<Form>) => setForm((before) => ({ ...before, ...part }));
  const riders = form.seats.filter(Boolean).length;
  const shared = useMemo(() => shareTrip({ km: form.km, perGallon: form.perGallon, gallon: amountOf(form.gallon), extra: amountOf(form.extra), riders, driverPays: form.driverPays }), [form, riders]);
  const ready = riders > 0 && shared.total > 0;
  const send = () => void whatsapp(W.words({ km: W.km(form.km), total: money(shared.total, currency), each: money(shared.each, currency), people: W.people(riders + 1) }));
  return (
    <Room title={W.title} line={W.line} onBack={onBack} footer={ready ? <Gold label={W.share} icon="share" onPress={send} /> : undefined}
      stage={<Car side={Math.min(width - 36, 340)} seats={form.seats} toggle={(index) => change({ seats: form.seats.map((on, i) => (i === index ? !on : on)) })} />}>
      {ready ? (
        <View style={styles.center}>
          <Text style={words.label}>{W.each}</Text>
          <Text style={styles.each}>{money(shared.each, currency)}</Text>
          <Text style={words.soft}>{W.whole(money(shared.total, currency), W.people(shared.payers))}</Text>
        </View>
      ) : <Note>{W.alone}</Note>}
      <Dial label={W.distance} min={5} max={600} step={5} value={form.km} onChange={(km) => change({ km })} show={W.km} />
      <Dial label={W.yield} min={10} max={120} value={form.perGallon} onChange={(perGallon) => change({ perGallon })} show={W.perGallon} />
      <Field label={W.price} value={form.gallon} keyboardType="decimal-pad" onChangeText={(gallon) => change({ gallon })} />
      <Field label={W.extra} value={form.extra} keyboardType="decimal-pad" onChangeText={(extra) => change({ extra })} />
      <Switch label={W.driverPays} value={form.driverPays} onChange={(driverPays) => change({ driverPays })} />
      <Quiet label={W.tell} icon="share" onPress={() => void whatsapp(W.tellWords(riders))} />
      <Quiet label={W.rides} icon="search" onPress={() => open('board', 'movilidad')} />
    </Room>
  );
}

function Car({ side, seats, toggle }: { side: number; seats: boolean[]; toggle: (index: number) => void }) {
  const scale = side / SHAPE.height;
  const [w, h] = [SHAPE.width * scale, side];
  return (
    <View style={{ width: w, height: h, alignSelf: 'center', marginVertical: 6 }} accessibilityLabel={W.scene}>
      <Svg width={w} height={h} viewBox={`0 0 ${SHAPE.width} ${SHAPE.height}`}>
        <Defs>
          <LinearGradient id="body" x1="0" y1="0" x2="1" y2="0.35"><Stop offset="0" stopColor="#3B4250" /><Stop offset="0.28" stopColor="#1A1F29" /><Stop offset="0.75" stopColor="#0C0F15" /><Stop offset="1" stopColor="#1B202A" /></LinearGradient>
          <LinearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#566274" /><Stop offset="0.4" stopColor="#141922" /><Stop offset="1" stopColor="#0A0D13" /></LinearGradient>
          <LinearGradient id="cabin" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#0B0E14" /><Stop offset="1" stopColor="#07090D" /></LinearGradient>
          <LinearGradient id="trim" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#F3DDAE" /><Stop offset="0.5" stopColor="#7E6130" /><Stop offset="1" stopColor="#C9A562" /></LinearGradient>
        </Defs>
        {[[6, 78], [182, 78], [6, 292], [182, 292]].map(([x, y]) => <Rect key={`${x}${y}`} x={x} y={y} width={12} height={54} rx={5} fill="#08090C" />)}
        <Path d="M100 6C140 6 170 16 178 46C186 80 184 120 184 160L186 320C186 372 176 404 150 411C118 417 82 417 50 411C24 404 14 372 14 320L16 160C16 120 14 80 22 46C30 16 60 6 100 6Z" fill="url(#body)" stroke="url(#trim)" strokeWidth={1.6} />
        <Path d="M34 104C60 88 140 88 166 104L158 138C130 126 70 126 42 138Z" fill="url(#glass)" />
        <Path d="M40 344C68 354 132 354 160 344L154 318C128 326 72 326 46 318Z" fill="url(#glass)" />
        <Path d="M42 140C70 128 130 128 158 140L156 316C128 324 72 324 44 316Z" fill="url(#cabin)" />
        <Path d="M60 26C84 18 116 18 140 26M56 56C84 46 116 46 144 56" stroke="rgba(243,221,174,0.22)" strokeWidth={1.4} fill="none" />
        <Path d="M28 34C34 26 44 22 52 20M172 34C166 26 156 22 148 20" stroke="#F6DDA4" strokeWidth={5} strokeLinecap="round" fill="none" />
        <Path d="M30 396C38 402 48 404 56 405M170 396C162 402 152 404 144 405" stroke="#B4432F" strokeWidth={5} strokeLinecap="round" fill="none" />
      </Svg>
      <Seat w={w} h={h} at={{ x: 0.335, y: 0.4 }} on fixed label={W.driver} />
      {SEATS.map((seat, index) => <Seat key={`${seat.x}${seat.y}`} w={w} h={h} at={seat} on={seats[index] ?? false} label={W.seat(index + 1, seats[index] ?? false)} onPress={() => toggle(index)} />)}
    </View>
  );
}

function Seat({ w, h, at, on, label, fixed = false, onPress }: { w: number; h: number; at: { x: number; y: number }; on: boolean; label: string; fixed?: boolean; onPress?: () => void }) {
  const down = useRef(new Animated.Value(1)).current;
  const to = (toValue: number) => Animated.spring(down, { toValue, stiffness: 320, damping: 17, mass: 0.6, useNativeDriver: true }).start();
  const side = w * 0.17;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} disabled={fixed} hitSlop={4} onPressIn={() => { press(); to(0.86); }} onPressOut={() => to(1)} onPress={onPress}
      style={{ position: 'absolute', left: at.x * w - side / 2, top: at.y * h - side * 0.62 }}>
      <Animated.View style={{ transform: [{ scale: down }] }}>
        <View style={[on ? gold : obsidian, { width: side, height: side * 0.94, borderRadius: side * 0.26 }]} />
        <View style={[on ? gold : obsidian, { width: side * 0.92, height: side * 0.34, borderRadius: side * 0.15, alignSelf: 'center', marginTop: -side * 0.14 }]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  each: { fontSize: 60, lineHeight: 70, fontWeight: '200', color: ink.title, fontVariant: ['tabular-nums'] },
});
