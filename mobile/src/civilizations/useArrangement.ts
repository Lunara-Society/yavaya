import { useEffect, useState } from 'react';
import { fetchLive } from '../business/public';
import { activityOf, arrange, todayFor, type Arrangement, type Usage } from './arrange';
import { emitCiv, onCiv } from './events';
import { readUsage, usageOn, noteVisit } from './usage';
import { civilizationById } from './registry';

/** How often the day's real activity is read again while the home is on screen. */
const LIVE_EVERY_MS = 120_000;

/**
 * The home's arrangement (civilizations/arrange.ts), in two steps so the
 * wheel never spins late: first from this phone's own usage (instant), then
 * with the day's real activity once the live feed answers. `first` is true
 * for the arrangement that may turn the wheel; later updates only change
 * emphasis and activity marks.
 */
export function useArrangement(onScreen: boolean): { arrangement: Arrangement | null; first: boolean } {
  const [state, setState] = useState<{ arrangement: Arrangement | null; first: boolean }>({ arrangement: null, first: true });
  useEffect(() => {
    if (!onScreen) return undefined;
    let alive = true;
    // The live feed always waits for this phone's usage, so it never overwrites it with nothing.
    const usageReady: Promise<Usage> = (async () => ((await usageOn()) ? readUsage() : {}))();
    void (async () => {
      const usage = await usageReady;
      if (alive) setState((prev) => (prev.arrangement ? prev : { arrangement: arrange(usage, {}, Date.now()), first: true }));
    })();
    const readLive = async () => {
      try {
        const [items, usage] = await Promise.all([fetchLive(), usageReady]);
        if (!alive) return;
        const counts = activityOf(items, Date.now());
        emitCiv({ type: 'activity', counts });
        setState({ arrangement: arrange(usage, counts, Date.now()), first: false });
      } catch {
        /* no live feed: no activity marks, never invented ones */
      }
    };
    void readLive();
    const timer = setInterval(() => void readLive(), LIVE_EVERY_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [onScreen]);
  return state;
}

/** Every opening of a civilization, from anywhere, counts as a visit (when the member allows it). */
let listening = false;
export function listenForVisits(): void {
  if (listening) return;
  listening = true;
  onCiv((e) => {
    if (e.type === 'open' && civilizationById(e.id)) void noteVisit(e.id);
  });
}

/**
 * Real events today for one district screen (live feed, last 24 hours, non-demo): a
 * civilization counts its wings too (Movilidad counts YavayaGo); a wing counts only itself.
 * 0 when there are none or the feed cannot be read: nothing is ever invented.
 */
export function useToday(districtId: string): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const items = await fetchLive();
        if (alive) setCount(todayFor(items, districtId, Date.now()));
      } catch {
        /* no feed, no number */
      }
    })();
    return () => {
      alive = false;
    };
  }, [districtId]);
  return count;
}
