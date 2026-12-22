import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { failed } from '../alerts/health';
import { press, tap, tick, useStill } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Gold, Rise, styles as kit } from '../hub/kit';
import { gold, ink, obsidian, recess, words } from '../hub/material';
import { callShort } from '../hub/outside';
import { VoiceKey } from '../hub/steps';
import { AID } from '../words/aid';
import type { Country } from './emergencyNumbers';

/** The pieces a step of "Primeros auxilios" is made of: large, few, and told apart without reading. */
const MS = 1000;

export async function dial(number: string): Promise<void> {
  press();
  if (!(await callShort(number))) failed('no dialler', 'aid');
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
  pill: { minHeight: 46, borderRadius: 15, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  pillText: { fontSize: 20, lineHeight: 25, fontWeight: '600', color: ink.title, fontVariant: ['tabular-nums'], letterSpacing: 0.5 },
  dont: { gap: 9, paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: ink.ember },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  item: { fontSize: 18, lineHeight: 24, color: ink.text },
  seconds: { gap: 9 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 4, transformOrigin: 'left' },
  times: { flexDirection: 'row', gap: 9 },
  mark: { flex: 1, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  markText: { fontSize: 22, lineHeight: 27, fontWeight: '600', color: ink.soft, fontVariant: ['tabular-nums'] },
  centre: { textAlign: 'center' },
});
