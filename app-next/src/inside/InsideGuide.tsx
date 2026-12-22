import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { forget, mayAlert, remind } from '../alerts/local';
import { done, tap } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Gold, Note, Quiet, Rise } from '../hub/kit';
import { gold, recess, words } from '../hub/material';
import { Answers, Running, useNow } from '../hub/steps';
import { useLocal } from '../local/store';
import { H } from '../words/hubs';
import { GUIDES, INSIDE as W, type To } from '../words/inside';
import { FAULT, stepAt, type Place } from './insideFacts';

/** One step: how far it goes, what has to be at hand, and what comes next. What to do is the page's own title. */
export function GuideBody({ place }: { place: Place }) {
  const { need, steps } = GUIDES[place.guide];
  if (place.step === FAULT) {
    return need ? <Rise style={[recess, styles.need]}><Icon name="wrench" size={26} /><View style={styles.grow}><Text style={words.label}>{W.need}</Text><Text style={words.body}>{need}</Text></View></Rise> : null;
  }
  // Whoever has wet hands likes to know what comes. After a question it depends on the answer.
  const after = steps[place.step]?.answers ? undefined : steps[place.step + 1];
  return (
    <View style={styles.way} accessible accessibilityLabel={W.step(place.step + 1, steps.length)}>
      <View style={styles.marks}>{steps.map((_, i) => <View key={i} style={[styles.mark, i <= place.step ? gold : recess]} />)}</View>
      <Text style={words.label}>{[W.step(place.step + 1, steps.length), after && W.then(after.say)].filter(Boolean).join('. ')}</Text>
    </View>
  );
}

export function GuideFooter({ place, onAnswer, onStart }: { place: Place; onAnswer: (to: To) => void; onStart: () => void }) {
  const step = stepAt(place);
  if (!step) return <Gold label={W.start} icon="next" onPress={onStart} />;
  if (step.minutes) return <Wait minutes={step.minutes} place={place} onGo={() => onAnswer('next')} />;
  if (step.answers) return <Answers options={step.answers.map(({ say, to }) => ({ say, onPress: () => onAnswer(to) }))} />;
  return <Gold label={W.next} icon="next" onPress={() => onAnswer('next')} />;
}

const MS_IN_MINUTE = 60_000;
const ALERT = 'adentro-espera';
/** A time that has to pass. The phone rings when it is over, so nobody has to stand there; and it goes on if the app is closed. */
function Wait({ minutes, place, onGo }: { minutes: number; place: Place; onGo: () => void }) {
  const [until, setUntil] = useLocal<number | null>(ALERT, null);
  const [silent, setSilent] = useState(false);
  const now = useNow(until !== null);
  const begin = async () => {
    tap();
    const at = Date.now() + minutes * MS_IN_MINUTE;
    setUntil(at);
    const rings = await mayAlert(true);
    setSilent(!rings);
    if (rings) await remind({ id: ALERT, channel: 'reminders', title: W.alertTitle, body: W.alertBody, path: `/app/hogar/inside?with=${place.guide}.${place.step + 1}`, when: { kind: 'once', at: new Date(at) } });
  };
  const go = () => { setUntil(null); void forget(ALERT); onGo(); };
  const left = until === null ? null : Math.max(0, Math.ceil((until - now) / 1000));
  if (left === null) return <><Gold label={W.wait(minutes)} icon="clock" onPress={() => void begin()} /><Quiet label={W.noWait} onPress={go} /></>;
  if (left === 0) return <Gold label={W.waitDone} icon="next" onPress={() => { done(); go(); }} />;
  return (
    <>
      {silent ? <Note tone="warn">{H.noAlerts}</Note> : null}
      <Running what={W.alertTitle} label={W.left} seconds={left} part={left / (minutes * 60)} action={W.noWait} onAction={go} />
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, gap: 2 },
  need: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18 },
  way: { gap: 8 },
  marks: { flexDirection: 'row', gap: 5 },
  mark: { flex: 1, height: 6, borderRadius: 3 },
});
