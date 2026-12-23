import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { forget, mayAlert, remind } from '../alerts/local';
import type { Gl } from '../engine/kit';
import { createLandScene, type LandScene } from '../engine/landScene';
import { done, useStill } from '../hub/feel';
import { Follow } from '../hub/Follow';
import { Note, Quiet, Room, Slab, Switch, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { PlaceField, type Town } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { Turntable } from '../hub/Turntable';
import { useLocal } from '../local/store';
import { hourWords, timeOf } from '../salud/careFacts';
import { BRIDGE as W } from '../words/districts';
import { ALERTS } from '../words/shared';
import { bearingOf, bridgeAt, hereOffset, homeOffset } from './bridgeFacts';
import { placeOf } from './places';

/** "El puente": home's hour, here's hour, and when a call finds both awake. The thread of light leaves from the town of one's people. */
const EVERY_MS = 15_000;
const HOUR = 60;
const SUNDAY = 1;
const REMINDER = 'puente:domingo';

export function Bridge({ onBack, open }: ToolProps) {
  const { width } = useWindowDimensions();
  const height = width * 0.98;
  const still = useStill();
  const scene = useRef<LandScene | null>(null);
  const [ready, setReady] = useState(false);
  const [stir, setStir] = useState(0);
  const [town, setTown] = useLocal<Town | null>('mi-gente', null);
  const [on, setOn] = useLocal('puente-aviso', false);
  const [problem, setProblem] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), EVERY_MS); return () => clearInterval(timer); }, []);
  const make = useCallback((gl: Gl, w: number, h: number) => { const land = createLandScene(gl, w, h); setReady(true); return land; }, []);

  const here = hereOffset(now);
  const home = homeOffset(town?.code ?? '');
  const bridge = bridgeAt(now, home, here);
  const place = useMemo(() => (town ? placeOf(town.code) : null), [town]);
  useEffect(() => {
    scene.current?.setTowns(town && place ? [{ code: town.code, ...place, posts: 12 }] : []);
    scene.current?.bridge(town && place ? town.code : null, bearingOf(here, home));
    setStir((n) => n + 1);
  }, [here, home, place, ready, town]);

  const change = async (next: boolean) => {
    if (!next || !bridge.best) { setOn(false); return void forget(REMINDER); }
    if (!(await mayAlert(true))) return setProblem(ALERTS.denied);
    setProblem(null);
    setOn(true);
    done();
    const at = Math.round((bridge.best.from + bridge.best.to) / 2);
    await remind({ id: REMINDER, channel: 'reminders', title: W.remindTitle, body: W.remindBody, path: '/diaspora', when: { kind: 'weekly', weekday: SUNDAY, hour: Math.floor(at / HOUR), minute: at % HOUR } });
  };
  const apart = W.hours(Math.abs(bridge.ahead) / HOUR);
  const say = bridge.ahead === 0 ? W.same : bridge.ahead > 0 ? W.ahead(apart) : W.behind(apart);
  return (
    <Room title={W.title} line={W.line} onBack={onBack}
      stage={(
        <View style={styles.stage}>
          <Turntable make={make} scene={scene} height={height} active still={still} stir={stir} label={W.map} />
          {town && place ? <Follow where={() => scene.current?.anchor(town.code) ?? null} width={width} height={height} active><Text style={styles.name} numberOfLines={1}>{town.name}</Text></Follow> : null}
        </View>
      )}>
      <PlaceField label={W.home} town={town} onChange={setTown} />
      {town ? (
        <>
          <Slab>
            <View style={styles.clocks}>
              <Clock name={`${W.there}, ${town.name}`} minutes={bridge.home} bright />
              <View style={styles.rule} />
              <Clock name={W.youHere} minutes={bridge.here} />
            </View>
            <Text style={[words.soft, styles.center]}>{say}</Text>
          </Slab>
          <Text style={[words.heading, { color: bridge.state === 'good' ? ink.gold : ink.ember }]}>{W[bridge.state]}</Text>
          {bridge.best ? <Text style={words.body}>{W.best(hourWords(timeOf(bridge.best.from)), hourWords(timeOf(bridge.best.to)))}</Text> : null}
          {bridge.best ? <Switch label={W.remind} hint={W.remindHint} value={on} onChange={(next) => void change(next)} /> : null}
          {problem ? <Note tone="warn">{problem}</Note> : null}
        </>
      ) : null}
      <View style={kit.pair}>
        <View style={kit.grow}><Quiet label={W.gift} icon="gift" onPress={() => open('gift')} /></View>
        <View style={kit.grow}><Quiet label={W.company} icon="company" onPress={() => open('company')} /></View>
      </View>
    </Room>
  );
}

/** An hour as large as it matters, and under it which half of the day. What joins them is a space that does not break. */
function Clock({ name, minutes, bright = false }: { name: string; minutes: number; bright?: boolean }) {
  const said = hourWords(timeOf(minutes));
  const [hour, ...half] = said.split('\u00a0');
  return (
    <View style={styles.clock} accessible accessibilityLabel={`${name}: ${said}`}>
      <Text style={[words.label, styles.center]} numberOfLines={2}>{name}</Text>
      <Text style={[styles.hour, !bright && { color: ink.soft }]}>{hour}</Text>
      <Text style={words.label}>{half.join('\u00a0')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { marginHorizontal: -18 },
  name: { position: 'absolute', top: 14, left: -110, width: 220, textAlign: 'center', fontFamily: 'serif', fontSize: 19, lineHeight: 25, color: ink.title, textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 8 },
  clocks: { flexDirection: 'row', alignItems: 'stretch' },
  clock: { flex: 1, alignItems: 'center', gap: 2 },
  rule: { width: 1, backgroundColor: ink.line },
  hour: { fontSize: 52, lineHeight: 60, fontWeight: '200', color: ink.title, fontVariant: ['tabular-nums'] },
  center: { textAlign: 'center' },
});
