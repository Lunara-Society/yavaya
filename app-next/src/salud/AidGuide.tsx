import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { EACH_S } from '../engine/aidActs';
import { Awake } from '../hub/Awake';
import { done } from '../hub/feel';
import { Choice, Gold, Quiet, Rise, Room } from '../hub/kit';
import { ink, words } from '../hub/material';
import { Answers, Running } from '../hub/steps';
import { useVoice } from '../hub/voice';
import { useLocal } from '../local/store';
import { AID, type Step, type Who } from '../words/aid';
import { BeatCount, useRelief } from './AidBeat';
import { after, aloud, forWho, goTo, noteLine, noting, stepAt, whoIn, written, type Note, type Spot } from './aidFacts';
import { AidNotes } from './AidNotes';
import { Bar, CallKeys, Dont, Seconds, Times } from './AidParts';
import { AidStage } from './AidStage';
import type { Country } from './emergencyNumbers';
import { useAidTimes } from './useAidTimes';
import { useBeat } from './useBeat';

/**
 * One emergency, a step at a time: what to do in letters that are read from afar, said out loud, and done over and over by
 * two people of glass, who never leave the page: from one step to the next they only change what they do.
 */
type Props = { from: Spot; country: Country; notes: readonly Note[]; onNote: (change: (notes: Note[]) => Note[]) => void; onBack: () => void };

export function AidGuide({ from, country, notes, onNote, onBack }: Props) {
  const [path, setPath] = useState<Spot[]>([from]);
  const [loud, setLoud] = useLocal('auxilios-voz', true);
  const [knows, setKnows] = useState<boolean | null>(null);
  const { say, hush } = useVoice();
  const here = path.at(-1)!;
  const step = stepAt(here);
  const ambulance = country.urgent[0]!.number;
  const number = (step?.call === 'poison' && country.poison?.number) || ambulance;
  const write = useCallback((note: Omit<Note, 'at'> & { at?: number }) => onNote((before) => noting(before, { at: Date.now(), ...note })), [onNote]);
  const times = useAidTimes({ loud, say, write });
  const breaths = knows ?? step?.beat?.breaths ?? false;
  const { time, beat } = useBeat({ on: Boolean(step?.beat), breaths, loud });
  const relief = useRelief(Boolean(step?.beat), loud, say);

  /** To an answer's step or, without one, to the next. */
  const go = (to: string | null) => setPath([...path, to === null ? after(here) : goTo(here, to)]);
  const back = () => (path.length === 1 ? onBack() : setPath(path.slice(0, -1)));
  const swapWho = (who: Who) => setPath([...path.slice(0, -1), forWho(here, who)]);

  // Every step is said when it arrives; what has to be written down or measured begins by itself.
  const key = `${here.topic} ${here.who} ${here.step}`;
  const { measure } = times;
  const arrives = useRef({ step, number });
  arrives.current = { step, number };
  useEffect(() => {
    const { step: now, number: dialled } = arrives.current;
    if (loud) say(now ? aloud(now, dialled) : `${AID.endTitle}. ${AID.endLine}`);
    else hush();
  }, [hush, key, loud, say]);
  useEffect(() => {
    const { step: now } = arrives.current;
    if (now?.notes?.how === 'itself') write({ what: now.notes.what });
    if (now?.lasts) measure(now.lasts);
  }, [key, measure, write]);

  const people = here.step === 0 || step?.beat ? whoIn(here.topic) : [];
  const each = step && EACH_S[step.act];
  return (
    <Room page={key} title={step ? written(step.say, number) : AID.endTitle} line={step ? step.more : AID.endLine} onBack={back}
      action={<Bar voice={loud} onVoice={() => setLoud(!loud)} number={ambulance} />}
      stage={(
        <View style={styles.stage}>
          {step?.no ? <Dont items={step.no} /> : null}
          <AidStage act={step?.act ?? 'stay'} time={time} />
          {step?.beat ? <BeatCount beat={beat} breaths={breaths} {...relief} /> : null}
        </View>
      )}
      footer={(
        <>
          {times.watch ? <Running what={times.watch.what} label={AID.lasting} seconds={times.watch.lasted} warn={times.watch.late} action={AID.stopped} onAction={times.ended} /> : null}
          {times.count ? <Running what={times.count.what} label={AID.left} seconds={times.count.left} part={times.count.part} action={AID.countStop} onAction={times.stop} /> : null}
          {step ? <Onward step={step} country={country} counting={times.count !== null} onCount={(minutes) => times.begin(written(step.say, number), minutes)} onGo={go} baby={here.who === 'baby'} /> : <Gold label={AID.again} icon="check" onPress={onBack} />}
        </>
      )}>
      <Awake />
      {step?.seconds ? <Seconds key={`${key} s`} seconds={step.seconds} doubt={step.doubt} /> : null}
      {step?.times && each ? <Times key={`${key} t`} count={step.times} each={each} /> : null}
      {step?.beat && breaths ? <Text style={words.soft}>{here.who === 'baby' ? AID.breatheBaby : AID.breatheHow}</Text> : null}
      {people.length > 0 ? <Choice label={AID.who} options={people} value={here.who} onChange={swapWho} /> : null}
      {step?.beat ? <Choice label={AID.breaths} options={[{ value: 'no', label: AID.breathsOff }, { value: 'yes', label: AID.breathsOn }]} value={breaths ? 'yes' : 'no'} onChange={(value) => setKnows(value === 'yes')} /> : null}
      {step?.notes?.how === 'asked' ? <When what={step.notes.what} notes={notes} onWrite={write} /> : null}
      {step ? null : <AidNotes notes={notes} />}
    </Room>
  );
}

/** What comes next: who to call, a time to count, what was seen, or simply the next one. Only one thing is ever gold. */
type Next = { step: Step; country: Country; baby: boolean; counting: boolean; onCount: (minutes: number) => void; onGo: (to: string | null) => void };
function Onward({ step, country, baby, counting, onCount, onGo }: Next) {
  const { call, minutes, answers, beat } = step;
  if (beat) return <Answers options={[{ say: AID.recovers, onPress: () => onGo(baby ? 'respira:baby/watch' : 'desmayo/side') }, { say: AID.arrived, onPress: () => onGo('end') }]} />;
  const counts = minutes !== undefined && !counting;
  return (
    <>
      {call ? <CallKeys kind={call} country={country} /> : null}
      {counts ? <Gold label={AID.count(minutes)} icon="clock" onPress={() => onCount(minutes)} /> : null}
      {answers ? <Answers options={answers.map(({ say, to }) => ({ say, onPress: () => onGo(to) }))} /> : null}
      {answers || call || counts ? null : <Gold label={AID.next} icon="next" onPress={() => onGo(null)} />}
      {!answers && (call || counts) ? <Quiet label={AID.next} icon="next" onPress={() => onGo(null)} /> : null}
    </>
  );
}

/** The hour something happened, written down with one touch while it is still known. */
function When({ what, notes, onWrite }: { what: string; notes: readonly Note[]; onWrite: (note: { what: string }) => void }) {
  const note = notes.find((other) => other.what === what);
  if (note) return <Rise><Text style={[words.body, styles.noted]}>{noteLine(note)}</Text></Rise>;
  return <Quiet label={`${AID.note}: ${what.charAt(0).toLowerCase()}${what.slice(1)}`} icon="clock" onPress={() => { done(); onWrite({ what }); }} />;
}

const styles = StyleSheet.create({
  stage: { gap: 14 },
  noted: { paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: ink.gold },
});
