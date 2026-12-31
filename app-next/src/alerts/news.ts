import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { apiRequest, sessionToken } from '../../../mobile/src/business/api';
import { alphaEnabled, checkAlpha } from '../alpha/accessClient';
import { restoreSession } from '../../../mobile/src/business/auth';
import { readLocal, writeLocal } from '../local/store';
import { deliverSun, waitingSun } from '../sunrise/deliver';
import { failed } from './health';
import { mayAlert, showNow } from './local';

/**
 * The server's alerts, on the phone. Android wakes the app a few times a day, it asks what is new
 * and shows it. No company in between carries the messages, and nothing is asked at night.
 *
 * It is not instant: Android decides when, and a phone saving battery takes longer. For something
 * instant there would have to be a push service, which needs the owner's Firebase account.
 */
const TASK = 'yavaya-avisos';
const EVERY_MINUTES = 30;
const STATE = 'avisos';
/** More than this many at once are said as one. */
const ONE_BY_ONE = 3;
const QUIET = { from: 21, to: 7 };
const SEEN_KEPT = 120;

export type News = { id: string; title: string; body: string | null; category: string; path: string | null; read: boolean; at: string };
type Kept = { on: boolean; seen: string[] };
const START: Kept = { on: false, seen: [] };

export const quietHour = (hour: number): boolean => hour >= QUIET.from || hour < QUIET.to;

/** What is new for this phone: unread, and not shown before. */
export const freshNews = (items: readonly News[], seen: readonly string[]): News[] => items.filter((item) => !item.read && !seen.includes(item.id));

async function look(show: boolean): Promise<void> {
  const reply = await apiRequest('/api/mobile/v1/alerts');
  const items = (reply.body as { items?: News[] } | null)?.items;
  if (!reply.ok || !items) return;
  const kept = readLocal(STATE, START);
  const fresh = freshNews(items, kept.seen);
  writeLocal(STATE, { ...kept, seen: [...fresh.map((item) => item.id), ...kept.seen].slice(0, SEEN_KEPT) });
  if (!show || fresh.length === 0) return;
  if (fresh.length > ONE_BY_ONE) return showNow('varios', `Tenés ${fresh.length} avisos nuevos`, fresh[0]!.title, '/notifications');
  await Promise.all(fresh.map((item) => showNow(item.id, item.title, item.body ?? '', item.path ?? '/notifications')));
}

TaskManager.defineTask(TASK, async () => {
  try {
    const looks = readLocal(STATE, START).on && !quietHour(new Date().getHours());
    // A sun raised without signal is delivered at any hour, whether or not the alerts are on: somebody is waiting for it.
    if (!looks && !waitingSun()) return BackgroundTask.BackgroundTaskResult.Success;
    // The app was closed: the session is read from the phone's keystore before asking.
    if (await restoreSession()) {
      const token = sessionToken();
      if (alphaEnabled() && (!token || await checkAlpha(token) !== 'allowed')) return BackgroundTask.BackgroundTaskResult.Success;
      await deliverSun();
      if (looks) await look(true);
    }
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (error) {
    failed(error, 'background');
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Something could not be sent: the phone tries again by itself, with the app closed. */
export function tryInTheBackground(): void {
  BackgroundTask.registerTaskAsync(TASK, { minimumInterval: EVERY_MINUTES }).catch((error: unknown) => failed(error, 'background'));
}

export const newsAreOn = (): boolean => readLocal(STATE, START).on;

/** Turns the alerts on, asking the phone, or off. Says whether they are on afterwards. */
export async function setNews(on: boolean): Promise<boolean> {
  try {
    if (on && !(await mayAlert(true))) return false;
    writeLocal(STATE, { ...readLocal(STATE, START), on });
    // What was already waiting is not news: only what comes from now on is shown.
    if (on) await look(false);
    if (on) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: EVERY_MINUTES });
    else if (await TaskManager.isTaskRegisteredAsync(TASK)) await BackgroundTask.unregisterTaskAsync(TASK);
    return on;
  } catch (error) {
    failed(error, 'news');
    return false;
  }
}
