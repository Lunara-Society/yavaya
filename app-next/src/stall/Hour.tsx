import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, G, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { forget, mayAlert, remind } from '../alerts/local';
import { done } from '../hub/feel';
import { Gold, Heading, Note, Quiet, Room, Switch, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { useLocal } from '../local/store';
import { driver } from '../roxi/driver';
import { ALERTS, HOUR as W } from '../words/shared';
import { HOUR_DAY, hourAt, type HourState } from './hourFacts';

/** "La Hora Yavaya": everybody in at once, once a week. A dial that takes the whole week to come round to it. */
const EVERY_MS = 20_000;
const REMINDER = 'hora:sabado';
/** Half past five: half an hour to get ready. Android counts the week from Sunday as 1. */
const REMIND = { kind: 'weekly', weekday: HOUR_DAY + 1, hour: 17, minute: 30 } as const;

export function Hour({ onBack }: ToolProps) {
  const { width } = useWindowDimensions();
  const [state, setState] = useState(() => hourAt(new Date()));
  const [on, setOn] = useLocal('hora-aviso', false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => { const timer = setInterval(() => setState(hourAt(new Date())), EVERY_MS); return () => clearInterval(timer); }, []);
  const change = async (next: boolean) => {
    if (!next) { setOn(false); return void forget(REMINDER); }
    if (!(await mayAlert(true))) return setProblem(ALERTS.denied);
    setProblem(null);
    setOn(true);
    done();
    await remind({ id: REMINDER, channel: 'reminders', title: W.alertTitle, body: W.alertBody, path: '/mercadito', when: REMIND });
  };
  return (
    <Room title={W.title} line={W.line} onBack={onBack} footer={<Gold label={state.live ? W.look : W.sell} onPress={() => driver.show(state.live ? { kind: 'shop', query: '' } : { kind: 'sell', fields: {} })} />}>
      <WeekDial side={Math.min(width - 76, 300)} state={state} />
      <Switch label={W.remind} hint={W.remindHint} value={on} onChange={(next) => void change(next)} />
      {problem ? <Note tone="warn">{problem}</Note> : null}
      <Heading>{W.prepare}</Heading>
      {W.steps.map((step, index) => <View key={step} style={styles.step}><Text style={[words.heading, styles.count]}>{index + 1}</Text><Text style={[words.body, kit.grow]}>{step}</Text></View>)}
      {state.live ? <Quiet label={W.sell} icon="camera" onPress={() => driver.show({ kind: 'sell', fields: {} })} /> : null}
    </Room>
  );
}

const DAYS = 7;
const TICKS = DAYS * 6;
const FULL = 360;

function WeekDial({ side, state }: { side: number; state: HourState }) {
  const middle = side / 2;
  const radius = middle - 16;
  const angle = state.part * FULL;
  const at = (degrees: number, r: number) => { const a = ((degrees - 90) * Math.PI) / 180; return [middle + Math.cos(a) * r, middle + Math.sin(a) * r] as const; };
  const [x, y] = at(Math.min(angle, FULL - 0.01), radius);
  const arc = `M${middle} ${middle - radius}A${radius} ${radius} 0 ${angle > FULL / 2 ? 1 : 0} 1 ${x} ${y}`;
  return (
    <View style={styles.dial} accessible accessibilityLabel={state.live ? `${W.now} ${W.minutes(state.minutesLeft)}` : `${W.left}: ${W.days(state.days, state.hours)}`}>
      <Svg width={side} height={side}>
        <Defs><LinearGradient id="hand" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#F8E8BF" /><Stop offset="1" stopColor="#A97C36" /></LinearGradient></Defs>
        {Array.from({ length: TICKS }, (_, i) => {
          const degrees = (i * FULL) / TICKS;
          const long = i % 6 === 0;
          const [x1, y1] = at(degrees, radius - (long ? 20 : 11));
          const [x2, y2] = at(degrees, radius - 5);
          return <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={degrees <= angle ? '#DDBB79' : 'rgba(233,207,150,0.26)'} strokeWidth={long ? 2.5 : 1.2} />;
        })}
        <Path d={arc} stroke="url(#hand)" strokeWidth={4} fill="none" strokeLinecap="round" />
        <G rotation={angle} origin={`${middle}, ${middle}`}><Line x1={middle} y1={middle - radius + 28} x2={middle} y2={middle - radius - 8} stroke="#FFF3D6" strokeWidth={5} strokeLinecap="round" /></G>
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.inside]}>
        <Text style={[words.label, styles.center]}>{state.live ? W.now : W.left}</Text>
        <Text style={[words.title, styles.center]}>{state.live ? W.minutes(state.minutesLeft) : W.days(state.days, state.hours)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dial: { alignSelf: 'center', marginVertical: 6 },
  inside: { alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 60 },
  center: { textAlign: 'center' },
  step: { flexDirection: 'row', gap: 14, alignItems: 'baseline' },
  count: { color: ink.gold, width: 18, textAlign: 'center' },
});
