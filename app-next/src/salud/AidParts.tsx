import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { failed } from '../alerts/health';
import { press, tap, tick, useStill } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Gold, Rise, styles as kit } from '../hub/kit';
import { gold, ink, obsidian, recess, words } from '../hub/material';
import { callShort } from '../hub/outside';
import { AID } from '../words/aid';
import { clock } from './aidFacts';
import type { Country } from './emergencyNumbers';

/** The pieces a step of "Primeros auxilios" is made of: large, few, and told apart without reading. */
const MS = 1000;

export async function dial(number: string): Promise<void> {
  press();
  if (!(await callShort(number))) failed('no dialler', 'aid');
}

/** The time now, told every so often while it matters. */
export function useNow(on: boolean, every = 500): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return undefined;
    setNow(Date.now());
    const watch = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(watch);
  }, [every, on]);
  return now;
}

/** Whether the phone says things out loud. */
export function VoiceKey({ voice, onVoice }: { voice: boolean; onVoice: () => void }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={AID.voiceOn} accessibilityState={{ checked: voice }} hitSlop={4} onPressIn={tap} onPress={onVoice} style={({ pressed }) => [obsidian, styles.key, pressed && kit.quietDown]}>
      <Icon name="hear" size={24} tint={voice ? ink.gold : ink.soft} weight={1.8} />
      {voice ? null : <View style={styles.muted} />}
    </Pressable>
  );
}

/** In the bar of every step: the voice, and the ambulance. */
export function Bar({ voice, onVoice, number }: { voice: boolean; onVoice: () => void; number: string }) {
  return (
    <>
      <VoiceKey voice={voice} onVoice={onVoice} />
      <Pressable accessibilityRole="button" accessibilityLabel={AID.call(number)} hitSlop={4} onPress={() => void dial(number)} style={({ pressed }) => [obsidian, styles.pill, pressed && kit.quietDown]}>
        <Icon name="phone" size={21} tint={ink.ember} weight={1.9} />
        <Text style={styles.pillText} maxFontSizeMultiplier={1.3}>{number}</Text>
      </Pressable>
    </>
  );
}

/** Two or three things that can be true. All weigh the same: none is the good one. */
export function Answers({ options }: { options: ReadonlyArray<{ say: string; onPress: () => void }> }) {
  return (
    <View style={styles.answers}>
      {options.map(({ say, onPress }) => (
        <Pressable key={say} accessibilityRole="button" accessibilityLabel={say} onPressIn={press} onPress={onPress} style={({ pressed }) => [obsidian, styles.answer, pressed && kit.quietDown]}>
          <Text style={[styles.answerText, options.length > 2 && styles.three]} maxFontSizeMultiplier={1.4}>{say}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** What people do, and hurts. */
export function Dont({ items }: { items: readonly string[] }) {
  return (
    <View style={styles.dont}>
      <Text style={[words.label, { color: ink.ember }]}>{AID.dont}</Text>
      {items.map((item) => (
        <View key={item} style={styles.row}><Icon name="close" size={22} tint={ink.ember} weight={2.2} /><Text style={[styles.item, kit.grow]}>{item}</Text></View>
      ))}
    </View>
  );
}

/** A few seconds that go by themselves; and when they are over, what to do with a doubt. */
export function Seconds({ seconds, doubt }: { seconds: number; doubt?: string }) {
  const at = useRef(new Animated.Value(0)).current;
  const [over, setOver] = useState(false);
  useEffect(() => {
    const run = Animated.timing(at, { toValue: 1, duration: seconds * MS, easing: Easing.linear, useNativeDriver: true });
    run.start(({ finished }) => { if (finished) { setOver(true); tick(); } });
    return () => run.stop();
  }, [at, seconds]);
  return (
    <View style={styles.seconds} accessibilityLiveRegion="polite">
      <View style={[recess, styles.track]}><Animated.View style={[gold, styles.fill, { transform: [{ scaleX: at }] }]} /></View>
      {over && doubt ? <Rise><Text style={words.heading}>{doubt}</Text></Rise> : <Text style={words.label}>{AID.seconds(seconds)}</Text>}
    </View>
  );
}

/** Where in its turn the hand arrives (engine/aidActs.ts): the mark lights when it does. */
const ARRIVES = 0.64;
/** So many, one after the other, counted along with who shows them. */
export function Times({ count, each }: { count: number; each: number }) {
  const [given, setGiven] = useState(0);
  useEffect(() => {
    let every: ReturnType<typeof setInterval> | null = null;
    const first = setTimeout(() => { setGiven(1); every = setInterval(() => setGiven((n) => n + 1), each * MS); }, each * ARRIVES * MS);
    return () => { clearTimeout(first); if (every) clearInterval(every); };
  }, [each]);
  const lit = given === 0 ? 0 : ((given - 1) % count) + 1;
  return (
    <View style={styles.times} accessible accessibilityLabel={String(count)}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[i < lit ? gold : recess, styles.mark]}><Text style={[styles.markText, i < lit && { color: ink.onGold }]} maxFontSizeMultiplier={1.2}>{i + 1}</Text></View>
      ))}
    </View>
  );
}

/** A time that is running, whatever the step: how long it has lasted, or how much is left. */
export function Running({ what, label, seconds, part, warn = false, action, onAction }: { what: string; label: string; seconds: number; /** How much of it is left, 0 to 1, when it has an end. */ part?: number; warn?: boolean; action: string; onAction: () => void }) {
  return (
    <View style={[recess, styles.running, warn && styles.warn]} accessibilityRole="timer">
      <View style={kit.grow}>
        <Text style={words.label}>{what}</Text>
        <View style={styles.time}><Text style={words.soft}>{label}</Text><Text style={[styles.clock, warn && { color: ink.ember }]} maxFontSizeMultiplier={1.3}>{clock(seconds)}</Text></View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={action} hitSlop={8} onPressIn={tap} onPress={onAction} style={({ pressed }) => [styles.small, pressed && kit.quietDown]}><Text style={[words.body, { color: ink.title }]}>{action}</Text></Pressable>
      {part === undefined ? null : <View style={[styles.left, { transform: [{ scaleX: Math.max(0, Math.min(1, part)) }] }]} />}
    </View>
  );
}

/** Who to call from here: the ambulance, or who knows about poisons; the ambulance is always in the bar too. */
export function CallKeys({ kind, country }: { kind: 'urgent' | 'poison'; country: Country }) {
  const ambulance = country.urgent[0]!;
  const first = (kind === 'poison' && country.poison) || ambulance;
  return (
    <>
      <Gold label={AID.call(first.number)} icon="phone" onPress={() => void dial(first.number)} />
      {first === ambulance ? null : <Text style={[words.label, styles.centre]}>{[first.who, first.hint, AID.grave(ambulance.number)].filter(Boolean).join('. ')}</Text>}
    </>
  );
}

/** Something that appears and stays a moment, and is felt too. */
export function useArrival(on: boolean) {
  const still = useStill();
  const at = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(at, { toValue: on ? 1 : 0, duration: still ? 0 : 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [at, on, still]);
  return at;
}

const styles = StyleSheet.create({
  key: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  muted: { position: 'absolute', width: 30, height: 2, borderRadius: 1, backgroundColor: ink.soft, transform: [{ rotate: '-42deg' }] },
  pill: { minHeight: 46, borderRadius: 15, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  pillText: { fontSize: 20, lineHeight: 25, fontWeight: '600', color: ink.title, fontVariant: ['tabular-nums'], letterSpacing: 0.5 },
  answers: { flexDirection: 'row', gap: 10 },
  answer: { flex: 1, minHeight: 66, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 10 },
  answerText: { fontSize: 18, lineHeight: 23, fontWeight: '600', color: ink.title, textAlign: 'center' },
  three: { fontSize: 16, lineHeight: 21 },
  dont: { gap: 9, paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: ink.ember },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  item: { fontSize: 18, lineHeight: 24, color: ink.text },
  seconds: { gap: 9 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 4, transformOrigin: 'left' },
  times: { flexDirection: 'row', gap: 9 },
  mark: { flex: 1, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  markText: { fontSize: 22, lineHeight: 27, fontWeight: '600', color: ink.soft, fontVariant: ['tabular-nums'] },
  running: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, overflow: 'hidden' },
  warn: { boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.85), inset 0 0 0 1px rgba(240,160,140,0.6)' },
  time: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  clock: { fontSize: 32, lineHeight: 38, fontWeight: '300', color: ink.title, fontVariant: ['tabular-nums'] },
  small: { minHeight: 46, justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: ink.line, paddingHorizontal: 14 },
  left: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: ink.gold, transformOrigin: 'left' },
  centre: { textAlign: 'center' },
});
