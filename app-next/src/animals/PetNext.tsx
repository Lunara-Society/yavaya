import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { done, useStill } from '../hub/feel';
import { Icon, type IconName } from '../hub/icons';
import { Choice, Dial, Quiet, Slab, styles as kit } from '../hub/kit';
import { ink, recess, words } from '../hub/material';
import { PET as W } from '../words/pets';
import { addDays, addMonths, AGO, dateOf, daysFrom, waited, type Shot, type Step } from './petFacts';
import type { Animal } from './pets';

/** One thing it needs: how much of the wait is over, when it is, why, and the way to write down that it was given. */
const SIGNS: Record<Shot, IconName> = { core: 'syringe', rabies: 'shield', worms: 'pill' };
const YOUNG_DAYS = 182;
const FILL_MS = 900;
const WEEK = 7;

function whenWords(step: Step, today: string): string {
  const now = dateOf(today);
  if (step.state === 'late') return W.late(daysFrom(step.by, today));
  if (step.state === 'now') return step.by > today ? W.dueBy(dateOf(step.by), now) : W.dueNow;
  return step.state === 'soon' ? W.dueIn(daysFrom(today, step.from), dateOf(step.from), now) : W.dueOn(dateOf(step.from), now);
}

const WHY = W.why;
/** Some reasons are the same for everything, some depend on what it is, and one on who it is for. */
function whyWords({ what, why }: Step, species: Animal['species']): string {
  if (why === 'year') return what === 'rabies' ? WHY.year.rabies : WHY.year[species];
  if (why === 'first' || why === 'again') return what === 'rabies' ? WHY[why].rabies : WHY[why].core;
  return WHY[why];
}

/** The wait, from the last one to the next: it fills up as the days pass. */
function Wait({ part, late }: { part: number; late: boolean }) {
  const still = useStill();
  const at = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) { at.setValue(part); return undefined; }
    const fill = Animated.timing(at, { toValue: part, duration: FILL_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    fill.start();
    return () => fill.stop();
  }, [at, part, still]);
  return <View style={[recess, styles.track]}><Animated.View style={[styles.fill, { backgroundColor: late ? ink.ember : ink.gold, transform: [{ scaleX: at }] }]} /></View>;
}

export function PetNext({ animal, step, today, onGiven, onOften }: { animal: Animal; step: Step; today: string; onGiven: (what: Shot, on: string) => void; onOften: (often: Animal['often']) => void }) {
  const [asking, setAsking] = useState(false);
  const [ago, setAgo] = useState<number | null>(null);
  const { what, state } = step;
  const give = (on: string) => { done(); setAsking(false); setAgo(null); onGiven(what, on); };
  const quick = { today: () => give(today), yesterday: () => give(addDays(today, -1)), week: () => give(addDays(today, -WEEK)), other: () => setAgo(0) };
  const chosen = AGO[ago ?? 0]!;
  const pressing = state === 'late' || state === 'now';
  return (
    <Slab>
      <View style={styles.top}>
        <View style={[recess, styles.sign]}><Icon name={SIGNS[what]} size={26} tint={state === 'late' ? ink.ember : ink.gold} /></View>
        <View style={kit.grow}>
          <Text style={words.heading}>{W.shots[animal.species][what]}</Text>
          <Text style={words.label}>{W.covers[animal.species][what]}</Text>
        </View>
      </View>
      <Wait part={waited(animal, step, today)} late={state === 'late'} />
      <Text style={[words.body, styles.when, { color: state === 'late' ? ink.ember : pressing ? ink.title : ink.text }]}>{whenWords(step, today)}</Text>
      <Text style={words.soft}>{whyWords(step, animal.species)}</Text>
      {what === 'worms' && daysFrom(animal.born, today) >= YOUNG_DAYS ? <Choice label={W.often} options={([1, 3] as const).map((months) => ({ value: String(months), label: W.oftenEach[months] }))} value={String(animal.often)} onChange={(months) => onOften(months === '1' ? 1 : 3)} /> : null}
      {asking ? (
        <>
          <Choice label={W.doneWhen} options={(Object.keys(quick) as (keyof typeof quick)[]).map((value) => ({ value, label: W.days[value] }))} value={ago === null ? null : 'other'} onChange={(day) => quick[day]()} />
          {ago === null ? null : <Dial label={W.ago} min={0} max={AGO.length - 1} value={ago} onChange={setAgo} show={() => W.agoWords(chosen.n, chosen.unit)} />}
          {ago === null ? null : <Quiet label={W.noteIt} icon="check" onPress={() => give(chosen.unit === 'week' ? addDays(today, -chosen.n * WEEK) : addMonths(today, -chosen.n))} />}
        </>
      ) : <Quiet label={W.done[what]} icon="check" onPress={() => setAsking(true)} />}
    </Slab>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  sign: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 2 },
  fill: { height: 8, borderRadius: 4, transformOrigin: 'left' },
  when: { fontWeight: '600', fontVariant: ['tabular-nums'] },
});
