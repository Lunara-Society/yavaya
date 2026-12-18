export type IdleCue = 'jewel' | 'clock' | 'attention' | 'spark';
const laterCues = ['clock', 'attention', 'spark'] as const;

/** The first cue remains one-shot. Later cues are optional and finite.
 * Chain timers so a busy JS queue never dispatches a burst of missed events. */
export const idleDelay = 30_000;
export function quietPeriod(notify: (ready: boolean) => void, later?: (cue: IdleCue) => void) {
  let generation = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function stop() {
    generation++;
    clearTimeout(timer);
    timer = undefined;
  }
  function reset(eligible: boolean) {
    stop();
    notify(false);
    if (!eligible) return;
    const token = generation;
    function schedule(index: number) {
      timer = setTimeout(() => {
        if (generation !== token) return;
        if (!index) notify(true);
        else later?.(laterCues[index - 1]!);
        if (later && generation === token && index < laterCues.length) schedule(index + 1);
      }, idleDelay);
    }
    schedule(0);
  }
  return { reset, stop };
}

/** A raised palm can go straight into the glance at its next natural cut.
 * Lift an empty hand first. Finish the same lowering motion afterwards. */
export function nextIdleStep(waiting: boolean, next: string, previous: string, justGlanced = false) {
  if (!waiting) return 'normal';
  if (next === 'ready') return 'lift';
  // Keep the event queued for the next neutral seam.
  if (next === 'hold' && justGlanced) return 'normal';
  if (next === 'hold' || (next === 'lower' && previous === 'receive')) return 'glance';
  return 'normal';
}


/** A nod starts and ends with both arms down. Respect an occupied hand. */
export function attentionAtSeam(next: string) {
  if (next === 'ready') return 'ack';
  if (next === 'hold') return 'hold';
  return null;
}
