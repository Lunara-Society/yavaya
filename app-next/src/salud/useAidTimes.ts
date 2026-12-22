import { useCallback, useEffect, useState } from 'react';
import { Vibration } from 'react-native';
import { done, wrong } from '../hub/feel';
import type { Voice } from '../hub/voice';
import { AID, type Step } from '../words/aid';
import type { Note } from './aidFacts';
import { useNow } from '../hub/steps';

/** What is counted while the next steps are read: a time that has to go by, and one that is being measured for the doctor. */
const MS = 1000;
const MINUTE_S = 60;
/** Felt through a pocket: three long ones. */
const OVER = [0, 400, 200, 400, 200, 400];

type Count = { what: string; from: number; minutes: number };
type Watch = NonNullable<Step['lasts']> & { from: number };

export function useAidTimes({ loud, say, write }: { loud: boolean; say: Voice['say']; write: (note: Omit<Note, 'at'> & { at?: number }) => void }) {
  const [count, setCount] = useState<Count | null>(null);
  const [watch, setWatch] = useState<Watch | null>(null);
  const now = useNow(count !== null || watch !== null);
  const left = count ? count.minutes * MINUTE_S - (now - count.from) / MS : 0;
  const lasted = watch ? Math.max(0, (now - watch.from) / MS) : 0;

  const over = count !== null && left <= 0;
  useEffect(() => {
    if (!over) return;
    Vibration.vibrate(OVER);
    if (loud) say(AID.over);
    setCount(null);
  }, [loud, over, say]);

  // It is said when it becomes too long, and once.
  const late = watch !== null && lasted > watch.warn * MINUTE_S;
  const warning = late ? watch.say : null;
  useEffect(() => {
    if (!warning) return;
    wrong();
    if (loud) say(warning);
  }, [loud, say, warning]);

  return {
    count: count && { what: count.what, left: Math.max(0, left), part: left / (count.minutes * MINUTE_S) },
    watch: watch && { what: watch.what, lasted, late },
    begin: (what: string, minutes: number) => { done(); setCount({ what, minutes, from: Date.now() }); },
    stop: () => setCount(null),
    measure: useCallback((lasts: NonNullable<Step['lasts']>) => setWatch((before) => before ?? { ...lasts, from: Date.now() }), []),
    ended: () => { if (!watch) return; write({ what: watch.what, at: watch.from, lasted: Math.round(lasted) }); setWatch(null); done(); },
  };
}
