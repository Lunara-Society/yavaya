import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '../../../mobile/src/business/auth';
import { count } from '../alerts/health';
import { forget, mayAlert, remind } from '../alerts/local';
import { tryInTheBackground } from '../alerts/news';
import { ask, useServer, type Reply } from '../hub/server';
import { useLocal } from '../local/store';
import { hourWords } from '../salud/careFacts';
import { SUNRISE as W } from '../words/sunrise';
import { deliverSun, keepSun, waitingSun } from './deliver';
import { BY, EMPTY_SUN, REMINDERS, later, phoneZone, remindersFor, risen, sunDay, timeOf, type MySun, type SunBook, type SunServer, type TheirSun } from './sunFacts';

/**
 * Everything the screens of "Buenos días" share: what this phone keeps, what the server says, and what can be done. A sun
 * is up from the moment the finger lets go: the server hears of it when it can.
 */
const EVERY_MS = 60_000;
const NOBODY: readonly TheirSun[] = [];
export const HOME_PATH = '/salud/buenos-dias';

export type Sunrise = {
  signed: boolean;
  book: SunBook;
  setBook: (next: (before: SunBook) => SunBook) => void;
  mine: MySun | null;
  theirs: readonly TheirSun[];
  /** Whether Yavaya can also write by email. */
  mail: boolean;
  /** Waiting for the first answer. */
  loading: boolean;
  message: string | null;
  /** The last sun, wherever it was raised, and whether it is this morning's. */
  lastAt: string | null;
  up: boolean;
  /** It is up here, and Yavaya has not heard yet. */
  waiting: boolean;
  reload: () => void;
  raise: (call?: boolean) => Promise<void>;
  save: (settings: { byMinute?: number; restDays?: number }) => Promise<Reply<SunServer>>;
  act: (id: string, body: object) => Promise<Reply<object>>;
  stop: (id: string) => Promise<Reply<object>>;
};

export function useSunrise(): Sunrise {
  const auth = useAuth();
  const signed = auth.status === 'signed_in';
  const [book, setBook] = useLocal<SunBook>('sol', EMPTY_SUN);
  const { data, message, loading, reload } = useServer<SunServer>(signed ? '/sunrise' : null, EVERY_MS);
  const [waiting, setWaiting] = useState(() => waitingSun() !== null);
  const mine = data?.mine ?? null;
  const theirs = data?.theirs ?? NOBODY;
  const lastAt = later(book.lastAt, mine?.lastAt ?? null);
  const up = risen(lastAt, new Date());

  const deliver = useCallback(async () => {
    if (!signed || !waitingSun()) return;
    const clear = await deliverSun();
    setWaiting(!clear);
    if (clear) reload(); else tryInTheBackground();
  }, [reload, signed]);
  // What waited is delivered on opening, and again each time the app comes back to the front.
  useEffect(() => {
    void deliver();
    const watch = AppState.addEventListener('change', (state) => { if (state === 'active') void deliver(); });
    return () => watch.remove();
  }, [deliver]);

  const raise = useCallback(async (call = false) => {
    const at = new Date().toISOString();
    setBook((before) => ({ ...before, lastAt: at }));
    count('sunrise.up');
    if (!signed) return;
    keepSun({ at, call });
    setWaiting(true);
    await deliver();
  }, [deliver, setBook, signed]);
  const save = useCallback(async (settings: { byMinute?: number; restDays?: number }) => {
    const reply = await ask<SunServer>('/sunrise', { ...settings, timeZone: phoneZone() }, 'PATCH');
    if (reply.ok) reload();
    return reply;
  }, [reload]);
  const act = useCallback(async (id: string, body: object) => {
    const reply = await ask<object>(`/sunrise/${id}`, body);
    if (reply.ok) reload();
    return reply;
  }, [reload]);
  const stop = useCallback(async (id: string) => {
    const reply = await ask<object>(`/sunrise/${id}`, undefined, 'DELETE');
    if (reply.ok) reload();
    return reply;
  }, [reload]);

  // The phone's own reminders follow what is true: the hours chosen, whether anybody would be told, and whether today's sun is up.
  const plan = { wakeMinute: book.wakeMinute, byMinute: mine?.byMinute ?? BY.usual, up, watched: Boolean(mine?.people.length) && mine?.state !== 'resting' };
  const wanted = JSON.stringify([sunDay(new Date()), plan]);
  const known = !signed || data !== null;
  const planning = useRef(plan);
  planning.current = plan;
  useEffect(() => {
    if (!known || book.planned === wanted) return;
    void setReminders(planning.current);
    setBook((before) => ({ ...before, planned: wanted }));
  }, [book.planned, known, setBook, wanted]);

  return { signed, book, setBook, mine, theirs, mail: data?.mail ?? false, loading: loading && !data, message, lastAt, up, waiting: waiting && signed, reload, raise, save, act, stop };
}

/** Sets them all again: what no longer holds is taken away first. Silent when the phone was told not to let the app ring. */
async function setReminders(plan: Omit<Parameters<typeof remindersFor>[0], 'now'>): Promise<void> {
  await forget(REMINDERS);
  const reminders = remindersFor({ ...plan, now: new Date() });
  if (reminders.length === 0 || !(await mayAlert(false))) return;
  await Promise.all(reminders.map(({ id, kind, at }) => remind({
    id,
    channel: 'reminders',
    title: W.remind[kind],
    body: kind === 'wake' ? W.remind.wakeBody : W.remind.lastBody(hourWords(timeOf(plan.byMinute))),
    path: HOME_PATH,
    when: { kind: 'once', at },
  })));
}
