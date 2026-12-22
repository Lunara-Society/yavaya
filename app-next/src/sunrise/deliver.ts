import { ask } from '../hub/server';
import { forgetLocal, readLocal, writeLocal } from '../local/store';
import { phoneZone, type SunServer } from './sunFacts';

/**
 * A sun raised without signal. It waits here with its own hour and is delivered as soon as there is some: when the app is
 * opened, and by the phone's own background round (src/alerts/news.ts) while it is closed. In a file of its own, because
 * both write it.
 */
const WAITING = 'sol-pendiente';
export type Waiting = { at: string; call: boolean };

export const waitingSun = (): Waiting | null => readLocal<Waiting | null>(WAITING, null);
export const keepSun = (sun: Waiting): boolean => writeLocal(WAITING, sun);

const NO_SIGNAL = 0;
const SIGNED_OUT = 401;
const TOO_MANY = 429;
const SERVER_FAILED = 500;
/** Worth trying again later. Anything else is an answer: the server took it, or will never take it. */
const later = (status: number): boolean => status === NO_SIGNAL || status === SIGNED_OUT || status === TOO_MANY || status >= SERVER_FAILED;

/** Says whether nothing is left waiting. */
export async function deliverSun(): Promise<boolean> {
  const sun = waitingSun();
  if (!sun) return true;
  const reply = await ask<SunServer>('/sunrise', { ...sun, timeZone: phoneZone() });
  if (!reply.ok && later(reply.status)) return false;
  // A newer one may have been raised while this one was on its way.
  if (waitingSun()?.at === sun.at) forgetLocal(WAITING);
  return waitingSun() === null;
}
