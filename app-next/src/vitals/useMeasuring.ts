import { useCallback, useEffect, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import { forget, mayAlert, remind } from '../alerts/local';
import { done, tick, wrong } from '../hub/feel';
import { canHear, useEar } from '../hub/senses';
import type { Voice } from '../hub/voice';
import { useLocal } from '../local/store';
import { useNow } from '../salud/AidParts';
import { HOW, VITALS as W } from '../words/vitals';
import { saidOf, toldOf, type Why } from './dialWords';
import { answerIn, isWhole, lowerOf, typable, typed, understood, type Heard } from './heardFacts';
import { averageOf, BETWEEN_MIN, kept, PLANS, REST_MIN, SWEET_MIN, type Book, type Kind, type Person, type Reading } from './vitalsFacts';

/**
 * Measuring, from the first word to what it means. What was heard is always asked back before it is kept: a number that was
 * misheard and kept would do harm. Step by step it goes as the health services ask: five minutes of rest, two readings a
 * minute apart, and their average.
 */
export type Wait = { why: Why; kind: Kind; person: string; from: number; until: number };
export type Moment =
  | { at: 'rest'; /** What the page is waiting for them to say. */ ask?: string; problem?: string }
  | { at: 'hearing' }
  | { at: 'typing'; digits: string }
  | { at: 'asked'; typed: boolean }
  | { at: 'told'; id: string }
  | { at: 'waits'; wait: Wait }
  | { at: 'steps'; step: number };
/** What the phone is listening for: a reading, the number that was missing from one, or a yes. */
type Ear = 'reading' | 'lower' | 'answer';

const MINUTE_MS = 60_000;
const SECOND_MS = 1000;
const LENGTH: Record<Why, number> = { again: BETWEEN_MIN, rest: REST_MIN, sweet: SWEET_MIN };
/** After this long, whoever comes back is not told to go on with what they left. */
const FORGOTTEN_MS = 30 * MINUTE_MS;
/** Felt through a pocket. */
const OVER = [0, 400, 200, 400];
const SWEET_ID = 'medida:dulce';
/** After the phone's own voice, before it listens: or it would hear itself. */
const ECHO_MS = 350;
const idFor = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

type Asked = {
  book: Book; setBook: (change: (before: Book) => Book) => void; person: Person;
  /** What they came with, and whether they came to measure step by step. */
  start: Heard | null; atOnce: boolean;
  loud: boolean; say: Voice['say'];
};

export function useMeasuring({ book, setBook, person, start, atOnce, loud, say }: Asked) {
  const [left, setLeft] = useLocal<Wait | null>('medidas-espera', null);
  const [last, setLast] = useLocal<Kind>('medidas-cual', 'pressure');
  // What was being waited for when the page was left goes on where it was.
  const [waiting] = useState(() => (!start && !atOnce && left && left.person === person.id && Date.now() - left.until < FORGOTTEN_MS ? left : null));
  const [heard, setHeard] = useState<Heard>(start ?? { kind: atOnce ? 'pressure' : (waiting?.kind ?? last) });
  const [moment, setMoment] = useState<Moment>(() => {
    if (atOnce) return { at: 'steps', step: 0 };
    if (start && isWhole(start)) return { at: 'asked', typed: false };
    if (waiting) return Date.now() < waiting.until ? { at: 'waits', wait: waiting } : { at: 'rest', ask: W.waited[waiting.why] };
    return { at: 'rest' };
  });
  const [byStep, setByStep] = useState(atOnce);
  /** The first of the two that are measured step by step. */
  const [first, setFirst] = useState<Reading | null>(null);

  const [ear, setEar] = useState<Ear>('reading');
  const [answer, setAnswer] = useState<string | null>(null);
  /** The reading whose lower number is missing. */
  const upper = useRef<Heard | null>(null);
  const { listening, problem, start: open, enough, drop } = useEar((text) => {
    if (ear === 'answer') { setAnswer(text); return; }
    if (ear === 'reading' || !upper.current) { setHeard((before) => understood(text, before.kind)); return; }
    const lower = lowerOf(text);
    if (lower !== undefined) setHeard({ ...upper.current, lower });
  });

  /** Which conversation this is: what was going to be heard after the phone's voice is not heard once they went on. */
  const turn = useRef(0);
  const pause = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quiet = useCallback(() => {
    turn.current += 1;
    if (pause.current) clearTimeout(pause.current);
    drop();
  }, [drop]);
  useEffect(() => () => { turn.current += 1; if (pause.current) clearTimeout(pause.current); }, []);

  /** Says it and, when it was said, goes on: at once when the phone is silent. */
  const tell = useCallback((text: string, then?: () => void) => {
    const mine = turn.current;
    const go = () => { if (then && turn.current === mine) pause.current = setTimeout(then, ECHO_MS); };
    if (loud) say(text, 'es', { onEnd: go }); else go();
  }, [loud, say]);
  const hear = useCallback((what: Ear) => { setEar(what); setAnswer(null); void open(); }, [open]);

  const listen = useCallback((half: Heard | null = null) => {
    quiet();
    upper.current = half;
    setHeard((before) => half ?? { kind: before.kind });
    setMoment({ at: 'hearing' });
    hear(half ? 'lower' : 'reading');
  }, [hear, quiet]);

  /** Asked back. Who said it out loud answers out loud, unless there is something they have to choose first. */
  const ask = useCallback((what: Heard & { upper: number }, how: 'voice' | 'keys' | 'start') => {
    setMoment({ at: 'asked', typed: how === 'keys' });
    if (how === 'keys') return;
    done();
    tell([`${saidOf(what)}.`, W.isIt, person.known ? '' : W.whose].join(' ').trim(), how === 'voice' && loud && person.known ? () => hear('answer') : undefined);
  }, [hear, loud, person.known, tell]);
  const came = useRef<Heard | 'steps' | null>(atOnce ? 'steps' : start);
  useEffect(() => {
    const what = came.current;
    came.current = null;
    if (what === 'steps') { tell(HOW.pressure[0]!); return; }
    if (what && isWhole(what)) ask(what, 'start');
  }, [ask, tell]);

  const begin = useCallback((why: Why) => {
    const from = Date.now();
    const wait: Wait = { why, kind: heard.kind, person: person.id, from, until: from + LENGTH[why] * MINUTE_MS };
    setLeft(wait);
    setLast(wait.kind);
    setMoment({ at: 'waits', wait });
    done();
    if (why !== 'sweet') return;
    // Fifteen minutes are long enough to put the phone down.
    void (async () => { if (await mayAlert(true)) await remind({ id: SWEET_ID, channel: 'reminders', title: W.remindSweet, body: W.remindSweetBody, path: '/salud/presion', when: { kind: 'once', at: new Date(wait.until) } }); })();
  }, [heard.kind, person.id, setLast, setLeft]);

  const save = (measure: Heard & { upper: number }) => {
    quiet();
    const reading: Reading = { ...measure, id: idFor(), person: person.id, at: Date.now() };
    const both = first ? averageOf([first, reading]) : null;
    const whole: Reading = both ? { ...reading, ...both } : reading;
    setBook((before) => {
      const people = before.people.map((one) => (one.id === person.id ? { ...one, known: true as const } : one));
      return kept({ people, readings: first ? before.readings.filter(({ id }) => id !== first.id) : before.readings }, whole);
    });
    const { key, tone, line } = toldOf(whole, person, book.readings);
    setLast(whole.kind);
    if (tone === 2 || tone === 3) wrong(); else done();
    // The first of two is only told by itself when it is one that cannot wait.
    if (byStep && !first && !PLANS[key]?.again && !PLANS[key]?.call) { setFirst(reading); begin('again'); tell(W.first); return; }
    setFirst(null);
    setByStep(false);
    setMoment({ at: 'told', id: whole.id });
    tell(`${saidOf(whole)}. ${line}`);
  };

  const answered = (text: string | null) => {
    const said = text === null ? null : answerIn(text, heard.kind);
    if (!said) return;
    if ('heard' in said) { setHeard(said.heard); if (isWhole(said.heard)) ask(said.heard, 'voice'); return; }
    if ('when' in said || 'place' in said) { setHeard((before) => ({ ...before, ...said })); tick(); return; }
    if (!said.yes) { tell(W.sayAgain, () => listen()); return; }
    if (isWhole(heard)) save(heard);
  };

  // When the phone stops listening, what it has is an answer; or a reading that is whole, or half, or nothing.
  const was = useRef(false);
  useEffect(() => {
    const stopped = was.current && !listening;
    was.current = listening;
    if (!stopped) return;
    if (moment.at === 'asked' && ear === 'answer') { answered(answer); return; }
    if (moment.at !== 'hearing') return;
    if (isWhole(heard)) { ask(heard, 'voice'); return; }
    if (heard.upper !== undefined && ear === 'reading') { setMoment({ at: 'rest', ask: W.other }); tell(W.other, () => listen(heard)); return; }
    wrong();
    setMoment({ at: 'rest', problem: problem && problem !== 'silence' ? problem : 'number' });
  });

  const wait = moment.at === 'waits' ? moment.wait : null;
  const now = useNow(wait !== null);
  const over = wait !== null && now >= wait.until;
  const waited = useCallback((why: Why, byItself: boolean) => {
    const what = why === 'again' && first ? W.second : W.waited[why];
    setLeft(null);
    setHeard(({ kind }) => ({ kind }));
    setMoment({ at: 'rest', ask: what });
    if (byItself) Vibration.vibrate(OVER);
    // They are here: the phone does not ring as well.
    if (why === 'sweet') void forget(SWEET_ID);
    tell(what);
  }, [first, setLeft, tell]);
  useEffect(() => { if (over && wait) waited(wait.why, true); }, [over, wait, waited]);

  const fresh = (kind: Kind, next: Moment) => { quiet(); setHeard({ kind }); setFirst(null); setByStep(false); setMoment(next); };
  const steps = HOW[heard.kind];
  return {
    heard, moment, first, half: ear === 'lower', answering: moment.at === 'asked' && listening, hears: canHear(),
    seconds: wait ? (wait.until - now) / SECOND_MS : 0, part: wait ? (now - wait.from) / (wait.until - wait.from) : 0,
    begin, save, enough,
    turnTo: (kind: Kind) => { setLast(kind); fresh(kind, { at: 'rest' }); },
    /** When what is missing is the lower number, only that one is asked for. */
    listen: () => listen(moment.at === 'rest' && moment.ask === W.other && heard.upper !== undefined ? heard : null),
    type: () => { quiet(); setHeard(({ kind }) => ({ kind })); setMoment({ at: 'typing', digits: '' }); },
    press: (digits: string) => { const fit = typable(digits, heard.kind); setHeard(typed(fit, heard.kind)); setMoment({ at: 'typing', digits: fit }); },
    /** What was typed was seen: it is only asked back when something has to be chosen. */
    typed: () => { if (!isWhole(heard)) return; if (!person.known || heard.kind === 'sugar' || heard.kind === 'heat') ask(heard, 'keys'); else save(heard); },
    /** "HI" and "LO" are readings too, and the ones that can least wait. */
    beyond: (what: Heard) => { setHeard(what); if (!isWhole(what)) return; if (person.known) save(what); else ask(what, 'keys'); },
    set: (more: Partial<Heard>) => setHeard((before) => ({ ...before, ...more })),
    stepByStep: () => { fresh('pressure', { at: 'steps', step: 0 }); setByStep(true); setLast('pressure'); tell(HOW.pressure[0]!); },
    step: (to: number) => {
      if (to >= steps.length) { begin('rest'); tell(W.waiting.rest); return; }
      setMoment({ at: 'steps', step: to });
      tell(steps[to]!);
    },
    skip: () => { if (wait) waited(wait.why, false); },
    leave: () => { setLeft(null); void forget(SWEET_ID); fresh(heard.kind, { at: 'rest' }); },
  };
}
