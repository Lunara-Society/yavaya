import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { dateOf, daysFrom } from '../animals/petFacts';
import { tap, useStill } from '../hub/feel';
import { Slab, styles as kit } from '../hub/kit';
import { ink, recess, words } from '../hub/material';
import type { Mood } from '../engine/motoScene';
import type { Part } from '../engine/motoShape';
import { MOTO as W } from '../words/moto';
import type { Bike } from './bikes';
import { everyOf, type Due, type Timed } from './motoFacts';

/** What it needs, one line for each part: how much of the wait is over, and what is left of it. */
const FILL_MS = 900;
/** Not a warning: something that has not been said yet. The 3D motorcycle lights it in the same colour. */
const UNSAID = '#A9C2EE';
export const tintOf = (mood: Mood): string => ({ late: ink.ember, now: ink.gold, soon: ink.title, fine: ink.soft, unknown: UNSAID })[mood];

/** When it is due, said as people do. */
export function whenWords(due: Due, today: string, wrong: boolean): string {
  const now = dateOf(today);
  if (wrong) return W.isWrong;
  if (due.mood === 'unknown') return W.unknown;
  if (due.mood === 'late') return due.by === 'km' ? W.passed(-due.km!) : W.passedDays(daysFrom(due.day, today));
  if (due.mood === 'now') return W.due;
  return due.by === 'km' ? W.within(due.km!, daysFrom(today, due.day)) : W.on(dateOf(due.day), now);
}

/** Why then: whose numbers they are. */
export function whyWords(bike: Bike, part: Timed, act: Due['act']): string {
  const every = W.every(everyOf(bike, part, act)!);
  const said = `${every.charAt(0).toUpperCase()}${every.slice(1)}`;
  return bike.own[part]?.[act] ? W.own(said) : W.maker(bike.model, said);
}

/** The wait, from the last time to the next: it fills up as the kilometres go by. */
export function Wait({ used, mood }: { used: number; mood: Mood }) {
  const still = useStill();
  const part = mood === 'unknown' ? 0 : Math.max(0, Math.min(1, used));
  const at = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) { at.setValue(part); return undefined; }
    const fill = Animated.timing(at, { toValue: part, duration: FILL_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    fill.start();
    return () => fill.stop();
  }, [at, part, still]);
  return <View style={[recess, styles.track]}><Animated.View style={[styles.fill, { backgroundColor: mood === 'late' ? ink.ember : ink.gold, transform: [{ scaleX: at }] }]} /></View>;
}

export function MotoRows({ bike, plan, today, onChoose }: { bike: Bike; plan: readonly Due[]; today: string; onChoose: (part: Part) => void }) {
  return (
    <Slab style={styles.slab}>
      {plan.map((due, i) => {
        const wrong = bike.wrong.includes(due.part);
        const when = whenWords(due, today, wrong);
        return (
          <Pressable key={due.part} accessibilityRole="button" accessibilityLabel={`${W.names[due.part]}. ${when}`} onPressIn={tap} onPress={() => onChoose(due.part)} style={({ pressed }) => [styles.row, i > 0 && styles.next, pressed && kit.dim]}>
            <View style={styles.line}>
              <Text style={[words.body, styles.name]}>{W.names[due.part]}</Text>
              <Text style={[words.label, styles.when, { color: tintOf(due.mood) }]}>{when}</Text>
            </View>
            <Wait used={due.used} mood={due.mood} />
          </Pressable>
        );
      })}
    </Slab>
  );
}

const styles = StyleSheet.create({
  slab: { gap: 0, paddingVertical: 6 },
  row: { gap: 9, paddingVertical: 13 },
  next: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ink.line },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  name: { fontWeight: '600' },
  when: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, transformOrigin: 'left' },
});
