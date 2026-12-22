import { StyleSheet, Text, View } from 'react-native';
import type { Part } from '../engine/motoShape';
import { Gold, Note, Quiet, Rise, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { MOTO as W } from '../words/moto';
import { GROUNDED, WALK, type Model, type Stop } from './motoFacts';
import { Specs } from './MotoPart';

/** The look before riding: one question at each part, with the camera there. It ends riding, or saying what cannot wait. */
export type Walked = { at: number; wrong: readonly Stop[] };
export const WALK_START: Walked = { at: 0, wrong: [] };
/** What was seen to be wrong and is a part of the motorcycle. The helmet is not. */
export const partsOf = (wrong: readonly Stop[]): Part[] => wrong.filter((stop) => stop !== 'helmet') as Part[];
export const stopOf = ({ at }: Walked): Stop | null => WALK[at] ?? null;

export function WalkPage({ walked, model, onSee }: { walked: Walked; model: Model; onSee: (part: Part) => void }) {
  const stop = stopOf(walked);
  if (!stop) return <End wrong={walked.wrong} onSee={onSee} />;
  const { ask, how } = W.stops[stop];
  return (
    <Rise key={stop} style={styles.ask}>
      <View style={styles.line}>
        {WALK.map((one, i) => <View key={one} style={[styles.mark, i < walked.at && styles.past, i === walked.at && styles.here, walked.wrong.includes(one) && styles.wrong]} />)}
      </View>
      <Text style={words.label}>{W.step(walked.at + 1, WALK.length)}</Text>
      <Text accessibilityLiveRegion="polite" style={styles.question}>{ask}</Text>
      <Text style={words.body}>{how}</Text>
      {stop === 'helmet' ? null : <Specs model={model} part={stop} />}
    </Rise>
  );
}

function End({ wrong, onSee }: { wrong: readonly Stop[]; onSee: (part: Part) => void }) {
  const parts = partsOf(wrong);
  const grounded = parts.some((part) => GROUNDED.includes(part));
  const bareheaded = wrong.includes('helmet');
  const [title, line] = grounded ? [W.notReady, W.notReadyLine(parts)] : [parts.length ? W.almost : W.ready, parts.length ? W.almostLine : W.readyLine];
  return (
    <Rise style={styles.ask}>
      <Text accessibilityLiveRegion="polite" style={[styles.question, grounded && { color: ink.ember }]}>{bareheaded && !grounded ? W.almost : title}</Text>
      {bareheaded && !parts.length ? null : <Text style={words.body}>{line}</Text>}
      {bareheaded ? <Note tone="warn">{W.noHelmet}</Note> : null}
      {parts.map((part) => <Quiet key={part} label={W.seeHow(part)} icon="search" onPress={() => onSee(part)} />)}
    </Rise>
  );
}

export function WalkFooter({ walked, onAnswer, onEnd }: { walked: Walked; onAnswer: (good: boolean) => void; onEnd: () => void }) {
  if (!stopOf(walked)) return <Gold label={W.finish} icon="check" onPress={onEnd} />;
  return (
    <View style={kit.pair}>
      <View style={kit.grow}><Quiet label={W.bad} tone="warn" onPress={() => onAnswer(false)} /></View>
      <View style={kit.grow}><Gold label={W.good} icon="check" onPress={() => onAnswer(true)} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  ask: { gap: 12 },
  line: { flexDirection: 'row', gap: 6 },
  mark: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(233,207,150,0.16)' },
  past: { backgroundColor: 'rgba(221,187,121,0.62)' },
  here: { backgroundColor: ink.title },
  wrong: { backgroundColor: ink.ember },
  question: { fontFamily: 'serif', fontSize: 28, lineHeight: 34, color: ink.title },
});
