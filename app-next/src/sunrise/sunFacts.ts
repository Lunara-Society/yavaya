/**
 * "Buenos días" (platform/docs/SUNRISE.md) on the phone: which morning it is, how each window stands, what is said and
 * when the phone reminds. The server decides who is told; this only has to agree with it about what a morning is.
 */
import { clock, dayKey, dosesFor, minutesOf, timeOf, visitsAhead, type CareBook } from '../salud/careFacts.ts';

export type SunState = 'up' | 'spoke' | 'resting' | 'late' | 'waiting';
type Spoke = { name: string; at: string } | null;
type Sun = { state: SunState; byMinute: number; timeZone: string; lastAt: string; callAt: string | null; restUntil: string | null; spoke: Spoke };
export type Person = { id: string; name: string; hugAt: string | null };
export type MySun = Sun & { people: Person[] };
export type TheirSun = Sun & { id: string; name: string; byEmail: boolean; hugAt: string | null };
/** What `/api/mobile/v1/sunrise` answers. */
export type SunServer = { mine: MySun | null; theirs: TheirSun[]; mail: boolean };
export type Whose = 'mine' | 'yours';
export type Invite = { whose: Whose; name: string; own: boolean };

/** The phones they wrote down for somebody they look after. They stay on this phone. */
export type Phones = { own: string; near: string; nearName: string };
export type SunBook = {
  /** What the voice calls them. */
  name: string;
  /** Whether the voice says good morning. */
  aloud: boolean;
  /** The last sun raised on this phone. */
  lastAt: string | null;
  /** When the phone says good morning, in minutes of the day. Null: it does not. */
  wakeMinute: number | null;
  /** Somebody to write to by WhatsApp, whether or not they have Yavaya. */
  friend: { name: string; phone: string };
  phones: Record<string, Phones>;
  /** The last hug that was already seen at the window. */
  hugSeen: string | null;
  /** What the phone's reminders were last set for, so they are only set again when that changes. */
  planned: string;
};
export const EMPTY_SUN: SunBook = { name: '', aloud: true, lastAt: null, wakeMinute: null, friend: { name: '', phone: '' }, phones: {}, hugSeen: null, planned: '' };

const HOUR_MS = 3_600_000;
const HOUR = 60;
/** Until three it is still last night: the same hour as on the server (SUNRISE_RULES.dayStartsMinute). */
export const DAY_STARTS = 3;
/** By when it should be up when nobody chose another hour, and between which hours they can. */
export const BY = { usual: 9 * HOUR, from: 5 * HOUR, to: 12 * HOUR, step: 15 } as const;
export const WAKE = { usual: 7 * HOUR, from: 4 * HOUR, to: 11 * HOUR, step: 15 } as const;

/** The morning a moment belongs to. */
export const sunDay = (at: Date): string => dayKey(new Date(at.getTime() - DAY_STARTS * HOUR_MS));
export const risen = (lastAt: string | null, now: Date): boolean => lastAt !== null && sunDay(new Date(lastAt)) === sunDay(now);
export const isNight = (now: Date): boolean => now.getHours() < DAY_STARTS;

/** The later of two moments, when there is any. */
export const later = (a: string | null, b: string | null): string | null => [a, b].filter((at): at is string => at !== null).sort((x, y) => Date.parse(x) - Date.parse(y)).at(-1) ?? null;

/** Somebody who has to be looked at before anything else. */
export const needsYou = (sun: TheirSun): boolean => sun.state === 'late' || sun.callAt !== null;
/** Who needs somebody first, then who is still in the dark, then the lit ones. */
const ORDER: Record<SunState, number> = { late: 0, waiting: 2, up: 3, spoke: 3, resting: 4 };
const placeOf = (sun: TheirSun): number => (sun.callAt && sun.state !== 'late' ? 1 : ORDER[sun.state]);
export const inOrder = (suns: readonly TheirSun[]): TheirSun[] => [...suns].sort((a, b) => placeOf(a) - placeOf(b));

/** "Ana", "Ana y Luis", "Ana, Luis e Inés". */
export function together(names: readonly string[]): string {
  const last = names.at(-1) ?? '';
  if (names.length < 2) return last;
  // Before the sound "i", "y" becomes "e". Matches "Inés" and "Hilda", not "Hierro". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%28i%7C%C3%AD%7Chi%28%3F!e%29%7Ch%C3%AD%29
  const and = /^(i|í|hi(?!e)|hí)/i.test(last) ? 'e' : 'y';
  return `${names.slice(0, -1).join(', ')} ${and} ${last}`;
}

const HOURS = ['', 'la una', 'las dos', 'las tres', 'las cuatro', 'las cinco', 'las seis', 'las siete', 'las ocho', 'las nueve', 'las diez', 'las once', 'las doce'];
const NOON = 12;
const HALF_DAY = 12;
const QUARTERS: Record<number, string> = { 0: '', 15: ' y cuarto', 30: ' y media' };
const PARTS: ReadonlyArray<[until: number, words: string]> = [[3, 'de la madrugada'], [12, 'de la mañana'], [13, 'del mediodía'], [19, 'de la tarde'], [24, 'de la noche']];

/** An hour as somebody says it, for the voice: "las ocho y media de la mañana". */
export function hourAloud(minutes: number): string {
  const hour = Math.floor(minutes / HOUR);
  const rest = minutes % HOUR;
  const part = PARTS.find(([until]) => hour < until)![1];
  return `${HOURS[hour % HALF_DAY || NOON]}${QUARTERS[rest] ?? ` y ${rest}`} ${part}`;
}

/** What is waiting for them today: what to take and where to go, from what this phone already keeps. */
export type Today = { doses: ReadonlyArray<{ minute: number; names: string[] }>; visits: ReadonlyArray<{ minute: number; what: string; place: string }> };
export function todayOf(book: CareBook, now: Date): Today {
  const left = dosesFor(book, now).filter((dose) => dose.state !== 'taken');
  const times = [...new Set(left.map((dose) => dose.time))];
  return {
    doses: times.map((time) => ({ minute: minutesOf(time), names: left.filter((dose) => dose.time === time).map((dose) => dose.medicine.name) })),
    visits: visitsAhead(book, now).filter((visit) => dayKey(new Date(visit.at)) === dayKey(now)).map((visit) => ({ minute: minutesOf(clock(new Date(visit.at))), what: visit.what, place: visit.place })),
  };
}

// --- The phone's own reminders ---------------------------------------------------------

export type Reminder = { id: string; kind: 'wake' | 'last'; at: Date };
export const REMINDERS = 'sol:';
/** Set one by one for this many days: a reminder that repeats by itself would also ring on a morning whose sun is already up. */
const DAYS_AHEAD = 14;
/** The last call comes this long before their people would be told. */
export const LAST_CALL = 30;

export function remindersFor({ now, wakeMinute, byMinute, up, watched }: { now: Date; wakeMinute: number | null; byMinute: number; up: boolean; /** Somebody would be told. */ watched: boolean }): Reminder[] {
  const from = up ? 1 : 0;
  // Counted from the morning it is, not from the date: at one in the night, the next sun is the one of this same date.
  const today = new Date(now.getTime() - DAY_STARTS * HOUR_MS);
  const morning = (days: number, minute: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + days, Math.floor(minute / HOUR), minute % HOUR);
  const wanted: Array<[Reminder['kind'], number]> = [
    ...(wakeMinute === null ? [] : [['wake', wakeMinute] as [Reminder['kind'], number]]),
    ...(watched ? [['last', byMinute - LAST_CALL] as [Reminder['kind'], number]] : []),
  ];
  return Array.from({ length: DAYS_AHEAD }, (_, index) => index + from)
    .flatMap((days) => wanted.map(([kind, minute]) => { const at = morning(days, minute); return { id: `${REMINDERS}${dayKey(at)}:${kind}`, kind, at }; }))
    .filter((reminder) => reminder.at.getTime() > now.getTime());
}

// --- Hours in two places ----------------------------------------------------------------

/** The zone this phone is in, or nothing if it will not say. */
export function phoneZone(): string {
  try {
    return new Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

/** What the clock on their wall says, in minutes of the day. Null when this phone does not know the zone. */
export function minuteIn(zone: string, at: Date): number | null {
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', hour: 'numeric', minute: 'numeric' }).formatToParts(at).map((part) => [part.type, part.value]));
    const minute = Number(parts.hour) * HOUR + Number(parts.minute);
    return Number.isFinite(minute) ? minute : null;
  } catch {
    return null;
  }
}

/** The hour over there, when it is not the same as here. */
export function theirMinute(zone: string, now: Date): number | null {
  const there = minuteIn(zone, now);
  return there === null || there === minutesOf(clock(now)) ? null : there;
}

/** The hour by which somebody's sun should be up, on this phone's own clock. */
export function byHere(sun: Pick<TheirSun, 'byMinute' | 'timeZone'>, now: Date): number {
  const there = minuteIn(sun.timeZone, now);
  const DAY = 24 * HOUR;
  return there === null ? sun.byMinute : (sun.byMinute + minutesOf(clock(now)) - there + DAY) % DAY;
}

/** A code as it is shown and as it is typed: "K7MT 4QXB". */
export const spaced = (code: string): string => `${code.slice(0, code.length / 2)} ${code.slice(code.length / 2)}`;
/** Everything that is not a letter or a digit. Matches the space of "K7MT 4QXB". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5EA-Z0-9%5D */
const BETWEEN = /[^A-Z0-9]/g;
/** A code of eight letters and digits, without the ones people confuse. Matches "K7MT4QXB"; rejects "gente" and "K7MT". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5B2-9BCDFGHJKMNPQRSTVWXYZ%5D%7B8%7D%24 */
const CODE = /^[2-9BCDFGHJKMNPQRSTVWXYZ]{8}$/;
export function codeIn(text: string | undefined): string | null {
  const code = (text ?? '').toUpperCase().replace(BETWEEN, '');
  return CODE.test(code) ? code : null;
}

export { timeOf };
