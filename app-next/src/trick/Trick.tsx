import * as ImagePicker from 'expo-image-picker';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { failed } from '../alerts/health';
import { done, press, wrong } from '../hub/feel';
import { Field, Gold, Heading, Note, Quiet, Rise, Room, Slab, styles as kit } from '../hub/kit';
import { ink, recess, words } from '../hub/material';
import { callShort, whatsapp } from '../hub/outside';
import { useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { canRead, dropPaper, readPaper } from '../read/reader';
import { piecesOf } from '../read/readFacts';
import { countryOf } from '../salud/emergencyNumbers';
import { SIGNS, STEPS, TRICK as W, type SignId } from '../words/trick';
import { Gauge } from './Gauge';
import { partsOf, readMessage, shown, type Level } from './trickFacts';

/**
 * "¿Será verdad?": somebody got a message and is worried. It shows, on the message itself, what gives a trick away, and what
 * to do. It reads words with rules anybody can check (trickFacts.ts); it never says that a message is true.
 */
const SHORTEST = 12;
const LONGEST = 3000;
const WIDEST = 320;
/** Where the needle rests for each answer; between "some" and "many" the score moves it. */
const PARTS: Record<Level, number> = { none: 0.1, key: 0.3, some: 0.52, many: 0.8, threat: 1 };
const PER_POINT = 0.02;
const MOST = 0.98;

export function Trick({ with: start, onBack }: ToolProps) {
  const { width } = useWindowDimensions();
  const [text, setText] = useState(start ?? '');
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const message = shown(useDeferredValue(text));
  const enough = message.length >= SHORTEST;
  const { signs, level, score, steps } = useMemo(() => readMessage(enough ? message : ''), [enough, message]);
  const part = enough ? Math.min(MOST, PARTS[level] + (level === 'some' || level === 'many' ? score * PER_POINT : 0)) : 0;
  useEffect(() => { if (enough) (level === 'none' ? done : wrong)(); }, [enough, level]);

  const pick = async () => {
    setProblem(null);
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (picked.canceled || !picked.assets[0]) return;
      setReading(true);
      const page = await readPaper(picked.assets[0].uri);
      dropPaper(picked.assets[0].uri, ...(page ? [page.uri] : []));
      const said = page ? piecesOf(page).map((piece) => piece.text).join('\n') : '';
      if (said) setText(said.slice(0, LONGEST)); else setProblem(W.noLetters);
    } catch (error) {
      failed(error, 'trick');
      setProblem(W.noLetters);
    } finally {
      setReading(false);
    }
  };
  const answer = W.levels[level];
  return (
    <Room title={W.title} line={W.line} onBack={onBack} stage={<Gauge part={part} level={enough ? answer.title : W.calm} width={Math.min(width - 60, WIDEST)} />}>
      {enough ? (
        <Rise key={level}>
          <Text accessibilityLiveRegion="polite" style={[words.title, level !== 'none' && level !== 'key' && { color: ink.ember }]}>{answer.title}</Text>
          <Text style={words.soft}>{answer.line}</Text>
        </Rise>
      ) : null}
      {enough && signs.length > 0 && level !== 'none' ? <Marked text={message} signs={signs} /> : (
        <Field label={W.message} value={text} placeholder={W.placeholder} multiline maxLength={LONGEST} onChangeText={setText} />
      )}
      {problem ? <Note tone="warn">{problem}</Note> : null}
      {!enough && canRead() ? <Quiet label={reading ? W.reading : W.pick} icon="camera" disabled={reading} onPress={() => void pick()} /> : null}
      {enough && level !== 'none' ? (
        <>
          {level === 'key' ? null : <Heading>{W.whyTitle}</Heading>}
          {level === 'key' ? null : signs.map(({ id }, order) => <Rise key={id} order={order}><Why id={id} number={order + 1} /></Rise>)}
          <Heading>{W.stepsTitle}</Heading>
          {steps.map((step) => <Text key={step} style={[words.body, styles.step]}>{STEPS[step]}</Text>)}
          {level === 'threat' ? <Police /> : null}
        </>
      ) : null}
      {enough ? (
        <>
          <Quiet label={W.tellSomebody} icon="share" onPress={() => { press(); void whatsapp(W.shared(message)); }} />
          <Quiet label={W.clear} icon="close" onPress={() => setText('')} />
          {level === 'none' || level === 'key' ? null : <Late />}
        </>
      ) : null}
      <Text style={words.label}>{W.limits}</Text>
    </Room>
  );
}

/** The message as it came, with what gives it away marked and numbered. */
function Marked({ text, signs }: { text: string; signs: ReturnType<typeof readMessage>['signs'] }) {
  const parts = useMemo(() => partsOf(text, signs), [signs, text]);
  const order = signs.map(({ id }) => id);
  return (
    <View style={[recess, styles.message]}>
      <Text style={[words.body, styles.said]}>
        {parts.map((part, i) => {
          const first = order.findIndex((id) => part.signs.includes(id));
          return first < 0 ? part.text : <Text key={i} style={styles.marked}>{part.text}<Text style={styles.number}>{` ${first + 1} `}</Text></Text>;
        })}
      </Text>
    </View>
  );
}

function Why({ id, number }: { id: SignId; number: number }) {
  return (
    <View style={styles.why}>
      <Text style={[words.heading, styles.count]}>{number}</Text>
      <Text style={[words.body, kit.grow]}>{SIGNS[id]}</Text>
    </View>
  );
}

/** Who to call about a threat where the member lives: the line for extortion where there is one, and the police. */
function Police() {
  const [town] = useTown();
  const { extortion, urgent } = countryOf(town?.code);
  const line = extortion ?? urgent.find(({ who }) => who.toLowerCase().includes('polic')) ?? urgent[0]!;
  return (
    <Slab>
      <Text style={styles.big}>{line.number}</Text>
      {line.hint ? <Text style={words.label}>{line.hint}</Text> : null}
      <Gold label={W.police(line.who)} icon="phone" onPress={() => void callShort(line.number)} />
    </Slab>
  );
}

function Late() {
  const [open, setOpen] = useState(false);
  if (!open) return <Quiet label={W.late} icon="clock" tone="warn" onPress={() => setOpen(true)} />;
  return (
    <Slab>
      <Text style={words.heading}>{W.late}</Text>
      {W.lateSteps.map((step, i) => <View key={step} style={styles.why}><Text style={[words.heading, styles.count]}>{i + 1}</Text><Text style={[words.body, kit.grow]}>{step}</Text></View>)}
    </Slab>
  );
}

const styles = StyleSheet.create({
  message: { padding: 18 },
  said: { lineHeight: 29 },
  marked: { color: '#FFE0B0', backgroundColor: 'rgba(217,103,78,0.30)', fontWeight: '600' },
  number: { color: '#1A1206', backgroundColor: ink.gold, fontSize: 12, fontWeight: '800' },
  why: { flexDirection: 'row', gap: 14, alignItems: 'baseline' },
  count: { width: 22, textAlign: 'center', color: ink.gold },
  step: { paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: ink.gold },
  big: { fontSize: 54, lineHeight: 62, fontWeight: '300', color: ink.title, fontVariant: ['tabular-nums'] },
});
