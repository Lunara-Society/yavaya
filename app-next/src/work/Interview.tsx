import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { failed } from '../alerts/health';
import { createMetronomeScene } from '../engine/metronomeScene';
import { Stage3D } from '../engine/Stage3D';
import { countWords } from '../hub/breaths';
import { done, press, useStill } from '../hub/feel';
import type { IconName } from '../hub/icons';
import { Key, Keys } from '../hub/Keys';
import { Choice, Gold, Heading, Quiet, Rise, Room } from '../hub/kit';
import { ink, words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { canHear } from '../hub/senses';
import { useAnswer } from '../hub/useAnswer';
import { useScene } from '../hub/useScene';
import { useVoice } from '../hub/voice';
import { useLocal } from '../local/store';
import { INTERVIEW as W, type JobKind, type Question } from '../words/interview';
import { Before, Rights } from './BeforeYouGo';
import { FAST, interviewOf, lookAt, mostOf, type Look } from './interviewFacts';
import { InterviewQuestion } from './InterviewQuestion';

/**
 * "Practicá la entrevista": the phone asks, they answer out loud, and it shows them what helped and what to change. Nobody
 * else hears it, and there is no mark: what is worth something is to have said it once before the day comes.
 */
type Answered = { look: Look; ticks: readonly number[] };
const EDGES = 36;

export function Interview({ onBack, open }: ToolProps) {
  const [kind, setKind] = useLocal<JobKind>('entrevista-para', 'shop');
  const [practised, setPractised] = useLocal<Record<string, number>>('entrevista', {});
  const [questions, setQuestions] = useState<Question[]>([]);
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answered>>({});
  const [written, setWritten] = useState('');
  const { speaking, say, hush } = useVoice();
  const answer = useAnswer();
  const question = questions[at];
  const over = questions.length > 0 && !question;
  const text = written || answer.text;
  const mine = question ? answers[question.id] : undefined;

  // Once they have finished, it is looked at.
  const ready = Boolean(question && text && !answer.open);
  useEffect(() => {
    if (!ready || !question) return;
    done();
    setAnswers((before) => ({ ...before, [question.id]: { look: lookAt(text, question, answer.pace), ticks: [] } }));
    setPractised((before) => ({ ...before, [question.id]: (before[question.id] ?? 0) + 1 }));
  }, [answer.pace, question, ready, setPractised, text]);

  const go = (to: number, all = questions) => {
    answer.drop();
    setWritten('');
    setAt(to);
    const next = all[to];
    if (next) say(next.ask); else hush();
  };
  const begin = () => { const all = interviewOf(kind, practised); press(); setAnswers({}); setQuestions(all); go(0, all); };
  const leave = () => { hush(); answer.drop(); setQuestions([]); setAt(0); };
  const talk = () => { press(); if (answer.open) return answer.end(); hush(); setWritten(''); answer.begin(); };
  const tick = (step: number) => question && mine && setAnswers({ ...answers, [question.id]: { ...mine, ticks: mine.ticks.includes(step) ? mine.ticks.filter((other) => other !== step) : [...mine.ticks, step] } });
  const last = at === questions.length - 1;

  const stage = <Metronome open={answer.open} pace={ready ? answer.pace : null} count={question ? W.count(at + 1, questions.length) : null} said={ready ? countWords(text) : 0} done={over ? Object.keys(answers).length : null} of={questions.length} />;
  if (over) {
    const looks = questions.flatMap(({ id }) => answers[id]?.look ?? []);
    const most = mostOf(looks);
    return (
      <Room page="over" title={W.done} line={looks.length > 0 ? W.doneLine(looks.length) : W.nothing} onBack={leave} stage={stage} footer={<Gold label={W.again} icon="mic" onPress={leave} />}>
        {most ? <Rise><Heading>{W.most}</Heading><Text style={words.body}>{W.better[most]}</Text></Rise> : null}
        {questions.map((item, order) => <Rise key={item.id} order={order}><Outcome question={item} ticks={answers[item.id]?.ticks.length ?? null} /></Rise>)}
        <Before open={open} />
        <Rights />
      </Room>
    );
  }
  if (question) {
    return (
      <Room page={question.id} title={question.ask} line={question.wants} onBack={leave} stage={stage}
        footer={(
          <Keys>
            <Key icon={speaking ? 'square' : 'hear'} label={speaking ? W.hush : W.hear} onPress={() => (speaking ? hush() : say(question.ask))} />
            {canHear() ? <Key icon={answer.open ? 'square' : 'mic'} label={answer.open ? W.enough : W.say} large onPress={talk} /> : null}
            <Key icon={last ? 'check' : 'after'} label={last ? W.finish : W.next} onPress={() => go(at + 1)} />
          </Keys>
        )}>
        <InterviewQuestion key={question.id} question={question} live={answer.open ? answer.text : null} look={mine && ready ? mine.look : null} ticks={mine?.ticks ?? []} problem={answer.problem} onTick={tick} onWrite={setWritten} onHear={() => say(question.example)} />
      </Room>
    );
  }
  return (
    <Room page="start" title={W.title} line={W.line} onBack={onBack} stage={stage} footer={<Gold label={W.start} icon="mic" onPress={begin} />}>
      <Choice label={W.job} options={W.jobs} value={kind} onChange={setKind} />
      <Opens label={W.before} icon="clock"><Before open={open} /></Opens>
      <Opens label={W.rights} icon="shield"><Rights /></Opens>
      <Text style={words.label}>{W.fair}</Text>
      {canHear() ? <Text style={words.label}>{W.voice}</Text> : null}
    </Room>
  );
}

/** Kept shut until it is wanted, so the first thing to do is one. */
function Opens({ label, icon, children }: { label: string; icon: IconName; children: ReactNode }) {
  const [shown, setShown] = useState(false);
  return shown ? <Rise>{children}</Rise> : <Quiet label={label} icon={icon} onPress={() => setShown(true)} />;
}

function Outcome({ question, ticks }: { question: Question; ticks: number | null }) {
  return (
    <View style={styles.outcome}>
      <Text style={words.body}>{question.ask}</Text>
      <View style={styles.parts}>{question.steps.map((step, i) => <View key={step} style={[styles.part, ticks !== null && i < ticks && styles.told]} />)}</View>
      <Text style={words.label}>{ticks === null ? W.unanswered : W.parts(ticks, question.steps.length)}</Text>
    </View>
  );
}

/** The metronome, and beside it what is happening. */
type Now = { open: boolean; pace: number | null; said: number; /** How many were answered, once it is over. */ done: number | null; of: number };
function Metronome({ count, ...now }: Now & { count: string | null }) {
  const { width } = useWindowDimensions();
  const still = useStill();
  const { scene, make, stir } = useScene(createMetronomeScene, (made) => { made.listen(now.open && !still); made.pace(now.pace); }, [now.open, now.pace, still]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={W.scene} style={[styles.stage, { width: width - EDGES }]}>
      <Stage3D make={make} scene={scene} active still={still} stir={stir} onFail={(error) => failed(error, 'metronome')} style={StyleSheet.absoluteFill} />
      <View style={styles.beside} pointerEvents="none">
        {count ? <Text style={words.label}>{count}</Text> : null}
        <Beside {...now} asked={count !== null} />
      </View>
    </View>
  );
}

function Beside({ open, pace, said, asked, done, of }: Now & { asked: boolean }) {
  if (done !== null) return <><Text style={styles.number}>{done}</Text><Text style={words.soft}>{W.answered(of)}</Text></>;
  if (open) return <><Text style={[words.heading, { color: ink.gold }]}>{W.listening}</Text><Text style={words.soft}>{W.pauses}</Text></>;
  if (said > 0) {
    return (
      <>
        <Text style={styles.number}>{pace ?? said}</Text>
        <Text style={words.soft}>{pace ? W.pace : W.words(said)}</Text>
        {pace ? <Text style={[words.label, { color: pace > FAST ? ink.ember : ink.gold }]}>{pace > FAST ? W.hurried : W.calm}</Text> : null}
      </>
    );
  }
  if (asked) return <Text style={words.soft}>{canHear() ? W.waiting : W.breatheLine}</Text>;
  return <><Text style={words.heading}>{W.breathe}</Text><Text style={words.soft}>{W.breatheLine}</Text></>;
}

const styles = StyleSheet.create({
  stage: { height: 208, borderRadius: 24, overflow: 'hidden', backgroundColor: '#0A0C11', boxShadow: 'inset 0 1px 0 rgba(255,231,186,0.2), 0 16px 28px rgba(0,0,0,0.5)' },
  beside: { position: 'absolute', left: 172, right: 16, top: 0, bottom: 0, justifyContent: 'center', gap: 5 },
  number: { color: ink.title, fontFamily: 'serif', fontSize: 46, lineHeight: 52, fontVariant: ['tabular-nums'] },
  outcome: { gap: 7 },
  parts: { flexDirection: 'row', gap: 5 },
  part: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#171C26' },
  told: { backgroundColor: ink.gold },
});
