import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Agree, Field, Gold, Heading, Note, Quiet, Rise, styles as kit } from '../hub/kit';
import { Icon } from '../hub/icons';
import { ink, recess, words } from '../hub/material';
import { canHear, type Ear } from '../hub/senses';
import { H } from '../words/hubs';
import { INTERVIEW as W, type Question } from '../words/interview';
import type { Look, Said } from './interviewFacts';

/** Under the question: help to build the answer, the answer as it is said, and what was seen in it. */
type Props = {
  question: Question;
  /** What is being said now; null when nobody is talking. */
  live: string | null;
  look: Look | null;
  ticks: readonly number[];
  problem: Ear['problem'];
  onTick: (step: number) => void;
  onWrite: (text: string) => void;
  onHear: () => void;
};

export function InterviewQuestion({ question, live, look, ticks, problem, onTick, onWrite, onHear }: Props) {
  if (live !== null) return live ? <View style={[recess, styles.said]}><Text style={[words.body, styles.line]}>{live}</Text></View> : null;
  return (
    <>
      {problem ? <Note tone="warn">{H.unheard[problem]}</Note> : null}
      {look ? <Seen question={question} look={look} ticks={ticks} onTick={onTick} /> : null}
      {!look && !canHear() ? <Write onWrite={onWrite} /> : null}
      <Help question={question} onHear={onHear} />
    </>
  );
}

function Seen({ question, look, ticks, onTick }: { question: Question; look: Look; ticks: readonly number[]; onTick: (step: number) => void }) {
  const good = look.good.length > 0 ? look.good : (['none'] as const);
  return (
    <>
      <View style={[recess, styles.said]} accessible accessibilityLabel={`${W.yours}. ${look.said.map(({ text }) => text).join(' ')}`}>
        <Text style={[words.body, styles.line]}>{look.said.map((word, i) => <Spoken key={i} word={word} />)}</Text>
      </View>
      {good.map((key, order) => <Rise key={key} order={order}><Remark icon="check" tint={ink.gold} text={W.good[key]} /></Rise>)}
      {look.better.map((key, order) => (
        <Rise key={key} order={good.length + order}>
          <Remark icon="next" tint={ink.ember} text={key === 'filler' && look.filler ? `${W.filler(look.filler.word, look.filler.times)} ${W.better.filler}` : W.better[key]} />
        </Rise>
      ))}
      <Heading>{W.didYou}</Heading>
      {question.steps.map((step, i) => <Agree key={step} label={step} value={ticks.includes(i)} onChange={() => onTick(i)} />)}
    </>
  );
}

function Spoken({ word }: { word: Said }) {
  return <><Text style={word.tone ? styles[word.tone] : undefined}>{word.text}</Text>{' '}</>;
}

function Remark({ icon, tint, text }: { icon: 'check' | 'next'; tint: string; text: string }) {
  return (
    <View style={styles.remark}>
      <Icon name={icon} size={20} tint={tint} weight={2.2} />
      <Text style={[words.body, kit.grow]}>{text}</Text>
    </View>
  );
}

/** For a phone that cannot write what is said: out loud first, and then by hand. */
function Write({ onWrite }: { onWrite: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <>
      <Note>{W.cannot}</Note>
      <Field label={W.write} value={text} placeholder={W.writeHint} multiline maxLength={1200} onChangeText={setText} />
      <Gold label={W.look} disabled={!text.trim()} onPress={() => onWrite(text.trim())} />
    </>
  );
}

function Help({ question, onHear }: { question: Question; onHear: () => void }) {
  const [shown, setShown] = useState(false);
  if (!shown) return <Quiet label={W.help} icon="book" onPress={() => setShown(true)} />;
  return (
    <Rise style={styles.help}>
      <Heading>{W.build}</Heading>
      {question.steps.map((step, i) => <View key={step} style={styles.remark}><Text style={[words.heading, styles.count]}>{i + 1}</Text><Text style={[words.body, kit.grow]}>{step}</Text></View>)}
      <Heading>{W.sample}</Heading>
      <Text style={[words.body, styles.sample]}>{question.example}</Text>
      <View style={kit.pair}>
        <View style={kit.grow}><Quiet label={W.hearSample} icon="hear" onPress={onHear} /></View>
        <View style={kit.grow}><Quiet label={W.helpShut} onPress={() => setShown(false)} /></View>
      </View>
    </Rise>
  );
}

const styles = StyleSheet.create({
  said: { padding: 18 },
  line: { lineHeight: 28 },
  good: { color: '#FFC860', fontWeight: '600' },
  care: { color: ink.ember, textDecorationLine: 'underline', textDecorationStyle: 'dotted' },
  remark: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  count: { width: 20, textAlign: 'center', color: ink.gold },
  help: { gap: 12 },
  sample: { paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: ink.gold, lineHeight: 26 },
});
