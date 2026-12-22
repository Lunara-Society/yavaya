import { useCallback, useMemo, useState } from 'react';
import type { Plate } from './plate';
import { BEGIN, type Spot } from './trace';

/** What the stone shows now, and who fills it: the lesson says so, step by step, and the stone stays the same one. */
export type Board = {
  /** With gold in its drawing and in so many of its syllables. Nothing of it, with -1. */
  show: (plate: Plate | null, syllables?: number, seconds?: number) => void;
  /** All of it in gold. */
  fill: (plate: Plate, seconds?: number) => void;
  /** Left for a finger to fill. */
  leave: (plate: Plate, then: () => void) => void;
  shine: () => void;
};
export type Shown = { plate: Plate | null; gold: Spot; seconds: number | undefined; full: (() => void) | undefined; shines: number };

const QUICK = 0.5;
export function useBoard(): { shown: Shown; board: Board } {
  const [shown, setShown] = useState<Shown>({ plate: null, gold: BEGIN, seconds: undefined, full: undefined, shines: 0 });
  const put = useCallback((next: Partial<Shown>) => setShown((before) => ({ ...before, full: undefined, ...next })), []);
  const board = useMemo<Board>(() => ({
    show: (plate, syllables = -1, seconds = QUICK) => put({ plate, gold: plate?.ends[syllables] ?? BEGIN, seconds }),
    fill: (plate, seconds = QUICK) => put({ plate, gold: plate.ends.at(-1) ?? BEGIN, seconds }),
    leave: (plate, then) => put({ plate, gold: BEGIN, full: then }),
    shine: () => setShown((before) => ({ ...before, shines: before.shines + 1 })),
  }), [put]);
  return { shown, board };
}
