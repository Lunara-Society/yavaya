import { useCallback, useEffect, useRef } from 'react';
import { useVoice } from '../hub/voice';

/**
 * What the phone's voice says, one thing after another, and what is to happen as each begins: the gold goes into a syllable
 * when that syllable is heard. A phone without a voice still shows it all, at the pace of somebody who speaks.
 */
export type Said = { say: string; /** 1 is as people talk. */ rate?: number; /** As it begins. */ on?: () => void; /** What is waited after it. */ rest?: number };

/** So long takes a letter to say, and nothing less than this, when there is no voice to go by. */
const LETTER_MS = 65;
const LEAST_MS = 700;
const REST_MS = 90;
export const SLOW = 0.72;

export function useTeller(): { tell: (lines: readonly Said[], then?: () => void) => void; hush: () => void; speaking: boolean } {
  const { speaking, say, hush: silence } = useVoice();
  /** Which telling this is: one that was cut short never goes on. */
  const turn = useRef(0);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hush = useCallback(() => {
    turn.current += 1;
    if (wait.current) clearTimeout(wait.current);
    silence();
  }, [silence]);
  const tell = useCallback((lines: readonly Said[], then?: () => void) => {
    hush();
    const mine = turn.current;
    const goOn = (at: number, ms: number) => { wait.current = setTimeout(() => { if (turn.current === mine) from(at); }, ms); };
    const from = (at: number) => {
      const line = lines[at];
      if (!line) { then?.(); return; }
      line.on?.();
      const rest = line.rest ?? REST_MS;
      if (!line.say) { goOn(at + 1, rest); return; }
      say(line.say, 'es', { ...(line.rate ? { rate: line.rate } : {}), onEnd: (said) => goOn(at + 1, said ? rest : Math.max(LEAST_MS, line.say.length * LETTER_MS)) });
    };
    from(0);
  }, [hush, say]);
  useEffect(() => hush, [hush]);
  return { tell, hush, speaking: speaking !== null };
}
