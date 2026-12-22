import { Asset } from 'expo-asset';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { failed } from '../alerts/health';
import { forget, mayAlert, remind } from '../alerts/local';
import { createMoonScene } from '../engine/moonScene';
import { Stage3D } from '../engine/Stage3D';
import { done, tap, tick, useStill } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Dial, Fact, Heading, Note, Rise, Room, Slab, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { PlaceField, useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { useScene } from '../hub/useScene';
import { useWhere } from '../hub/useWhere';
import { useLocal } from '../local/store';
import { dayWords, hourWords, momentWords } from '../salud/companyFacts';
import { MOON as W } from '../words/districts';
import { H } from '../words/hubs';
import { clockAt, leanOf, midnightAt, moonDay, moonlit, moonOn, phasesAfter, seasonOf, shapeOf, sunDay, tideOn, whenSeen, type PhaseDay, type PhaseName, type Place } from './moonFacts';

/**
 * "La luna": how it will be any night of the coming month from one's own town, worked out on the phone. A finger
 * across it goes through the days and the shadow crosses its face; underneath, what people here use it for.
 */
const DAYS = 30;
const DAY_MS = 86_400_000;
/** The whole width of the screen is this many nights. */
const ACROSS = 12;
const TALL = 1.12;
/** An alert for a phase comes in the afternoon, with time to look up. */
const TELL_HOUR = 17;
const FACE = require('../../assets/luna/cara.photo') as number;

const upper = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
/** A night, counted from today's, by the name people give it. Everything here is in the town's own day and hour. */
function nightWords(days: number, today: Date, place: Place): string {
  if (days < 2) return days === 0 ? W.tonight : W.tomorrow;
  return upper(dayWords(clockAt(new Date(today.getTime() + days * DAY_MS), place), clockAt(today, place)));
}

export function Moon({ onBack }: ToolProps) {
  const { width } = useWindowDimensions();
  const [town, setTown] = useTown();
  const { place, name } = useWhere(town);
  const [now] = useState(() => new Date());
  const today = useMemo(() => midnightAt(now, place), [now, place]);
  const [days, setDays] = useState(0);
  const night = useMemo(() => {
    const midnight = new Date(today.getTime() + days * DAY_MS);
    const at = whenSeen(midnight, place);
    return { ...moonOn(at), lean: leanOf(at, place), moon: moonDay(midnight, place), sun: sunDay(midnight, place), light: moonlit(midnight, place) };
  }, [days, place, today]);
  const face = useRef<string | null>(null);
  const still = useStill();
  const [faced, setFaced] = useState(false);
  const { scene, make, stir } = useScene(createMoonScene, (stage) => { if (face.current) stage.setFace({ localUri: face.current }); stage.setNight(night); }, [night, faced]);
  useEffect(() => {
    // Read by the graphics chip, which wants a file on the phone and not something inside the app.
    const bring = async () => {
      try {
        const { localUri } = await Asset.fromModule(FACE).downloadAsync();
        face.current = localUri;
        setFaced(localUri !== null);
      } catch (error) { failed(error, 'moon-face'); }
    };
    void bring();
  }, []);

  const go = useCallback((next: number) => setDays((before) => { const day = Math.max(0, Math.min(DAYS - 1, next)); if (day !== before) tick(); return day; }), []);
  const hands = useDays(width, days, go);
  const season = seasonOf(night.part);
  const tide = tideOn(night.part);
  const phases = useMemo(() => phasesAfter(now, 4), [now]);
  const hour = (at: Date | null) => (at ? hourWords(clockAt(at, place)) : W.not);
  return (
    <Room title={W.title} line={W.line(name)} onBack={onBack}
      stage={(
        <View style={styles.stage}>
          <Stage3D make={make} scene={scene} active still={still} stir={stir} onFail={(error) => failed(error, 'moon')} style={{ width, height: width * TALL }} />
          <View {...hands} accessible accessibilityRole="adjustable" accessibilityLabel={W.scene} accessibilityValue={{ text: `${nightWords(days, today, place)}. ${W.shape[shapeOf(night.part)]}` }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={({ nativeEvent }) => go(days + (nativeEvent.actionName === 'increment' ? 1 : -1))} style={StyleSheet.absoluteFill} />
        </View>
      )}>
      <View style={styles.name}>
        <Text accessibilityLiveRegion="polite" style={[words.title, styles.center]}>{W.shape[shapeOf(night.part)]}</Text>
        <Text style={[words.body, styles.center]}>{upper(W.season[season]!)} · {W.lit(night.lit)}</Text>
        <Text style={[words.soft, styles.center]}>{night.light ? W.light(hour(night.light.from), hour(night.light.to)) : W.dark}</Text>
      </View>
      <Dial label={W.night} min={0} max={DAYS - 1} value={days} onChange={setDays} show={(value) => nightWords(value, today, place)} />
      <View>
        <Fact name={W.rises} value={hour(night.moon.rise)} />
        <Fact name={W.sets} value={hour(night.moon.set)} />
        <Fact name={W.dawn} value={hour(night.sun.rise)} />
        <Fact name={W.dusk} value={hour(night.sun.set)} />
      </View>
      <Rise key={season}>
        <Slab>
          <View style={styles.row}><Icon name="sprout" /><Text style={words.heading}>{W.field}</Text></View>
          <Text style={words.body}>{W.custom[season]}</Text>
          <Text style={words.label}>{W.honest}</Text>
        </Slab>
      </Rise>
      {tide ? (
        <Slab>
          <View style={styles.row}><Icon name="tide" /><Text style={words.heading}>{W.sea}</Text></View>
          <Text style={words.body}>{W.tide[tide]}</Text>
          <Text style={words.label}>{W.tideNote}</Text>
        </Slab>
      ) : null}
      <Heading>{W.next}</Heading>
      {phases.map((phase) => <Coming key={phase.name} phase={phase} now={now} place={place} onGo={() => { tap(); go((midnightAt(phase.at, place).getTime() - today.getTime()) / DAY_MS); }} />)}
      <PlaceField label={W.town} town={town} onChange={setTown} />
      <Text style={words.label}>{W.credit}</Text>
    </Room>
  );
}

/** A finger across the moon goes through the nights; up and down still moves the page. */
function useDays(width: number, days: number, go: (days: number) => void) {
  const now = useRef({ width, days, go });
  now.current = { width, days, go };
  return useMemo(() => {
    let start = 0;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => { start = now.current.days; },
      onPanResponderMove: (_, g) => now.current.go(start - Math.round((g.dx / now.current.width) * ACROSS)),
    }).panHandlers;
  }, []);
}

/** One of the four that have a date: when it falls, and a touch to be told that afternoon, or not to be. */
function Coming({ phase, now, place, onGo }: { phase: PhaseDay; now: Date; place: Place; onGo: () => void }) {
  const [asked, setAsked] = useLocal<string | null>(`luna-${phase.name}`, null);
  const [refused, setRefused] = useState(false);
  const wall = clockAt(phase.at, place);
  // The day is the town's; the hour it rings at, the one of whoever is holding the phone.
  const rings = new Date(wall.getFullYear(), wall.getMonth(), wall.getDate(), TELL_HOUR);
  const told = asked === rings.toISOString();
  const day = momentWords(wall.toISOString(), clockAt(now, place));
  const id = `luna:${phase.name}`;
  const change = async () => {
    tap();
    if (told) { setAsked(null); await forget(id); return; }
    const may = await mayAlert(true);
    setRefused(!may);
    if (!may || !(await remind({ id, channel: 'reminders', title: W.remindTitle[phase.name]!, body: W.remindBody, path: '/campo/luna', when: { kind: 'once', at: rings } }))) return;
    done();
    setAsked(rings.toISOString());
  };
  return (
    <>
      <View style={styles.coming}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${W.shape[phase.name]}. ${day}`} onPress={onGo} style={styles.which}>
          <Disc name={phase.name} />
          <View style={kit.grow}><Text style={words.body}>{W.shape[phase.name]}</Text><Text style={words.label}>{day}</Text></View>
        </Pressable>
        {rings > now ? (
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: told }} accessibilityLabel={`${W.tell}. ${W.shape[phase.name]}`} onPress={() => void change()} hitSlop={6} style={styles.bell}>
            <Icon name={told ? 'check' : 'bell'} size={21} /><Text style={[words.label, { color: ink.gold }]}>{told ? W.told : W.tell}</Text>
          </Pressable>
        ) : null}
      </View>
      {refused ? <Note tone="warn">{H.noAlerts}</Note> : null}
    </>
  );
}

const SIZE = 34;
/** The lit half of each: right, whole, left, or only the edge. */
const LIT: Record<PhaseName, string | null> = { new: null, first: 'M17 3A14 14 0 0 1 17 31Z', full: 'M17 3A14 14 0 0 1 17 31A14 14 0 0 1 17 3Z', last: 'M17 3A14 14 0 0 0 17 31Z' };
const Disc = ({ name }: { name: PhaseName }) => (
  <Svg width={SIZE} height={SIZE} viewBox="0 0 34 34" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Circle cx={17} cy={17} r={14} fill="#12161F" stroke="rgba(233,222,198,0.38)" strokeWidth={1} />
    {LIT[name] ? <Path d={LIT[name]!} fill="#E9DEC6" /> : null}
  </Svg>
);

const styles = StyleSheet.create({
  stage: { marginHorizontal: -18, marginTop: -4, overflow: 'hidden' },
  name: { gap: 4, marginTop: -6 },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  coming: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  which: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
  bell: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 7 },
});
