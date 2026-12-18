/** One notification per continuous quiet period. Revoking a timer also
 * invalidates its callback if the JS event queue already holds it. */
export const idleDelay = 30_000;
export function quietPeriod(notify: (ready: boolean) => void) {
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
    timer = setTimeout(() => {
      if (generation === token) notify(true);
    }, idleDelay);
  }
  return { reset, stop };
}

/** A raised palm can go straight into the glance at its next natural cut.
 * Lift an empty hand first. Finish the same lowering motion afterwards. */
export function nextIdleStep(waiting: boolean, next: string, previous: string) {
  if (!waiting) return 'normal';
  if (next === 'ready') return 'lift';
  if (next === 'hold' || (next === 'lower' && previous === 'receive')) return 'glance';
  return 'normal';
}
