import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { countWords, paceOf, type Breath } from './breaths';
import { goOn } from './dictate';
import { useEar, type Ear } from './senses';

/**
 * A long answer, with its pauses. The phone's voice typing stops at every pause, so it is asked again and again until they
 * say they are done, nothing more is said, or it has been too long.
 */
export type Answer = {
  text: string;
  open: boolean;
  /** Words a minute, once it is over. */
  pace: number | null;
  problem: Ear['problem'];
  begin: () => void;
  end: () => void;
  /** They went on to something else. */
  drop: () => void;
};

const LONGEST_MS = 150_000;
/** The voice service of some phones needs a moment between one breath and the next. */
const BETWEEN_MS = 120;
type Clock = { from: number; to: number; first: number; last: number };

export function useAnswer(): Answer {
  const [kept, setKept] = useState('');
  const [breath, setBreath] = useState('');
  const [open, setOpen] = useState(false);
  const [pace, setPace] = useState<number | null>(null);
  const breaths = useRef<Breath[]>([]);
  const clock = useRef<Clock | null>(null);
  const began = useRef(0);
  const asked = useRef(false);
  const again = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { listening, problem, start, enough, drop: quit, forgive } = useEar((text) => {
    const now = Date.now();
    const words = countWords(text);
    clock.current = clock.current ? { ...clock.current, to: now, last: words } : { from: now, to: now, first: words, last: words };
    setBreath(text);
  });
  const rest = useCallback(() => { if (again.current) clearTimeout(again.current); again.current = null; }, []);
  useEffect(() => rest, [rest]);

  /** If they said they were done just as the phone was beginning to listen, it does not go on listening. */
  const listen = useCallback(async () => {
    await start();
    if (asked.current) quit();
  }, [quit, start]);

  const finish = useCallback(() => {
    rest();
    setPace(paceOf(breaths.current));
    setOpen(false);
  }, [rest]);

  // One breath has ended: it is kept, and unless that was all, the phone listens again.
  const was = useRef(false);
  useEffect(() => {
    const ended = was.current && !listening;
    was.current = listening;
    if (!ended || !open) return;
    const time = clock.current;
    clock.current = null;
    if (time) breaths.current.push({ words: time.last - time.first, ms: time.to - time.from });
    setKept((before) => goOn(before, breath));
    setBreath('');
    const over = !breath || asked.current || problem !== null || Date.now() - began.current > LONGEST_MS;
    if (over) return finish();
    again.current = setTimeout(() => (AppState.currentState === 'active' && !asked.current ? void listen() : finish()), BETWEEN_MS);
  }, [breath, finish, listen, listening, open, problem]);

  // The phone could not even begin: they said no to the microphone, or it has no voice service.
  useEffect(() => { if (open && problem !== null && !listening) finish(); }, [finish, listening, open, problem]);

  const begin = useCallback(() => {
    breaths.current = [];
    clock.current = null;
    asked.current = false;
    began.current = Date.now();
    setKept('');
    setBreath('');
    setPace(null);
    setOpen(true);
    void listen();
  }, [listen]);
  const end = useCallback(() => { asked.current = true; if (listening) enough(); else finish(); }, [enough, finish, listening]);
  const drop = useCallback(() => {
    rest();
    quit();
    forgive();
    setOpen(false);
    setKept('');
    setBreath('');
    setPace(null);
  }, [forgive, quit, rest]);
  const text = goOn(kept, breath);
  // "Nothing was heard" is only news when nothing at all was.
  return { text, open, pace, problem: problem === 'silence' && text ? null : problem, begin, end, drop };
}
