import * as Notifications from 'expo-notifications';
import { failed } from './health';

/**
 * The phone's own reminders: medicines, appointments, the weekly hour. They are set on the phone and
 * ring without signal and without Yavaya's server knowing they exist.
 */
export type Channel = 'reminders' | 'news' | 'rescue';

const { AndroidImportance, SchedulableTriggerInputTypes: When } = Notifications;
/** Three knocks: long enough to notice in a pocket, not an alarm. */
const KNOCK = [0, 240, 160, 240];
const RING = [0, 900, 700, 900, 700, 900, 700, 900];

const CHANNELS: Record<Channel, Notifications.NotificationChannelInput> = {
  reminders: { name: 'Medicinas y citas', importance: AndroidImportance.HIGH, vibrationPattern: KNOCK },
  news: { name: 'Lo nuevo para vos', importance: AndroidImportance.DEFAULT },
  rescue: { name: 'Llamada de rescate', importance: AndroidImportance.MAX, vibrationPattern: RING, sound: 'llamada.mp3' },
};

/** What the phone does with an alert that arrives while the app is open: it shows it, quietly. */
export function startAlerts(): void {
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
  Object.entries(CHANNELS).forEach(([id, channel]) => { Notifications.setNotificationChannelAsync(id, channel).catch((error: unknown) => failed(error, 'channel')); });
}

/** Asks once, at the moment it is needed. False means the member said no: the screen says what that costs. */
export async function mayAlert(ask: boolean): Promise<boolean> {
  try {
    const now = await Notifications.getPermissionsAsync();
    if (now.granted) return true;
    return ask && now.canAskAgain ? (await Notifications.requestPermissionsAsync()).granted : false;
  } catch (error) {
    failed(error, 'permission');
    return false;
  }
}

/** Android's "at the exact minute" permission, for medicines. Without it a reminder may come a few minutes late. */
export async function mayBeExact(): Promise<boolean> {
  try {
    return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

type Moment = { kind: 'daily'; hour: number; minute: number } | { kind: 'weekly'; weekday: number; hour: number; minute: number } | { kind: 'once'; at: Date };
type Reminder = { id: string; channel: Channel; title: string; body: string; path?: string; when: Moment };

function trigger({ when, channel }: Reminder): Notifications.SchedulableNotificationTriggerInput {
  const same = { channelId: channel, delivery: channel === 'news' ? 'bestEffort' : 'alarmClock' } as const;
  if (when.kind === 'daily') return { type: When.DAILY, hour: when.hour, minute: when.minute, ...same };
  if (when.kind === 'weekly') return { type: When.WEEKLY, weekday: when.weekday, hour: when.hour, minute: when.minute, ...same };
  return { type: When.DATE, date: when.at, ...same };
}

/** Sets one reminder. The same id replaces the one before, so changing an hour never leaves two. */
export async function remind(reminder: Reminder): Promise<boolean> {
  try {
    await Notifications.cancelScheduledNotificationAsync(reminder.id);
    if (reminder.when.kind === 'once' && reminder.when.at.getTime() <= Date.now()) return false;
    await Notifications.scheduleNotificationAsync({ identifier: reminder.id, content: { title: reminder.title, body: reminder.body, data: { path: reminder.path ?? null }, sound: true }, trigger: trigger(reminder) });
    return true;
  } catch (error) {
    failed(error, 'remind');
    return false;
  }
}

/** Takes away every reminder whose id starts like this: one medicine has one per hour of the day. */
export async function forget(prefix: string): Promise<void> {
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(all.filter((item) => item.identifier.startsWith(prefix)).map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)));
  } catch (error) {
    failed(error, 'forget');
  }
}

/** Shows something now. */
export async function showNow(id: string, title: string, body: string, path: string | null, channel: Channel = 'news'): Promise<void> {
  try {
    await Notifications.scheduleNotificationAsync({ identifier: id, content: { title, body, data: { path }, sound: true }, trigger: { channelId: channel } });
  } catch (error) {
    failed(error, 'show');
  }
}
