import type { Mood } from '../engine/motoScene.ts';
import type { Part } from '../engine/motoShape.ts';
import { addDays, addMonths, daysFrom } from '../animals/petFacts.ts';

/**
 * What a motorcycle needs next, by the kilometres it has run and by the days that have gone. Every number is its maker's own,
 * read in the owner's manuals one by one: docs/movilidad/MOTO-CARE.md says which page. They are where it starts; what the
 * manual of somebody's own motorcycle says is written over them.
 */
export type Model = 'xr' | 'ybr' | 'fz' | 'boxer' | 'other';
/** Lights are looked at every time somebody rides, so they are never due. */
export type Timed = Exclude<Part, 'lights'>;
/** Looked at (cleaned, tightened, oiled), or changed for a new one. */
export type Act = 'look' | 'renew';
/** Kilometres from one time to the next, months after which it is due anyway, and when it is due the first time of all. */
export type Every = { km?: number; months?: number; first?: number };
type Rule = Partial<Record<Act, Every>>;

const YEAR = 12;
const CHAIN: Rule = { look: { km: 500 } };
/** The air in the tyres: "at least once a month" (Honda), and cold. */
const TYRES: Rule = { look: { months: 1 } };
const TWO_YEARS: Rule = { renew: { months: 2 * YEAR } };

export const MAKERS: Record<Model, Record<Timed, Rule>> = {
  xr: {
    chain: { look: { km: 1000 } }, oil: { renew: { km: 4000, months: YEAR, first: 1000 } }, brakes: { look: { km: 4000, months: YEAR, first: 1000 } }, tyres: TYRES,
    plug: { look: { km: 4000 }, renew: { km: 8000 } }, air: { renew: { km: 16000 } }, valves: { look: { km: 4000, first: 1000 } }, fluid: TWO_YEARS,
  },
  ybr: {
    chain: CHAIN, oil: { renew: { km: 3000, first: 1000 } }, brakes: { look: { km: 3000, first: 1000 } }, tyres: TYRES,
    plug: { look: { km: 3000 }, renew: { km: 6000 } }, air: { look: { km: 3000 }, renew: { km: 6000 } }, valves: { look: { km: 3000 } }, fluid: TWO_YEARS,
  },
  fz: {
    chain: CHAIN, oil: { renew: { km: 3000, first: 1000 } }, brakes: { look: { km: 3000, first: 1000 } }, tyres: TYRES,
    plug: { look: { km: 3000, first: 1000 }, renew: { km: 12000 } }, air: { look: { km: 3000, first: 1000 }, renew: { km: 16000 } }, valves: { look: { km: 3000, first: 1000 } }, fluid: TWO_YEARS,
  },
  boxer: {
    chain: CHAIN, oil: { renew: { km: 5000, first: 750 } }, brakes: { look: { km: 5000 }, renew: { km: 15000 } }, tyres: TYRES,
    plug: { look: { km: 5000, first: 750 }, renew: { km: 15000 } }, air: { look: { km: 5000 }, renew: { km: 15000 } }, valves: { look: { km: 5000, first: 750 } }, fluid: { renew: { km: 30000 } },
  },
  // One we have no manual of: the shortest time any of the four gives, so that nothing is told too late.
  other: {
    chain: CHAIN, oil: { renew: { km: 3000, months: YEAR, first: 750 } }, brakes: { look: { km: 3000, months: YEAR, first: 1000 }, renew: { km: 15000 } }, tyres: TYRES,
    plug: { look: { km: 3000, first: 750 }, renew: { km: 6000 } }, air: { look: { km: 3000, first: 1000 }, renew: { km: 6000 } }, valves: { look: { km: 3000, first: 750 } }, fluid: { renew: { km: 30000, months: 2 * YEAR } },
  },
};
export const TIMED = Object.keys(MAKERS.other) as Timed[];

/** What each maker prints on its last pages, and nobody has at hand at the petrol station: litres of oil, pounds of air, millimetres of chain. */
export type Spec = {
  oil: { litres: number; grade: string; norm: string };
  /** Pounds, cold: in front and behind, for one and for two. */
  air: { alone: readonly [number, number]; two: readonly [number, number] };
  slack: readonly [number, number];
  plug: { name: string; gap: readonly [number, number] };
  /** The least tread a tyre may have, in millimetres. */
  tread: number | null;
};
export const SPECS: Record<Exclude<Model, 'other'>, Spec> = {
  xr: { oil: { litres: 1, grade: '10W-30', norm: 'JASO MA' }, air: { alone: [22, 22], two: [22, 29] }, slack: [20, 30], plug: { name: 'NGK CPR8EA-9', gap: [0.8, 0.9] }, tread: 3 },
  ybr: { oil: { litres: 1, grade: '20W-50', norm: 'JASO MA' }, air: { alone: [25, 29], two: [29, 33] }, slack: [20, 30], plug: { name: 'NGK CR6HSA', gap: [0.6, 0.7] }, tread: 1 },
  fz: { oil: { litres: 1, grade: '10W-40', norm: 'JASO MA' }, air: { alone: [29, 33], two: [29, 33] }, slack: [30, 40], plug: { name: 'NGK CPR8EA-9', gap: [0.8, 0.9] }, tread: 1 },
  boxer: { oil: { litres: 1, grade: '20W-50', norm: 'JASO MA2' }, air: { alone: [25, 28], two: [25, 32] }, slack: [25, 30], plug: { name: 'Champion PRZ9HC', gap: [0.7, 0.8] }, tread: null },
};

export type Done = { part: Part; act: Act; km: number; on: string };
export type Ride = {
  model: Model;
  /** The kilometres it said, and the day somebody read them. */
  reading: { km: number; on: string };
  /** Whether its counter still counts. Without it, the kilometres are those since it was written down here. */
  counts: boolean;
  /** Kilometres in a week, as its rider says. */
  week: number;
  done: readonly Done[];
  /** The rider's own kilometres, over the maker's. */
  own: Partial<Record<Timed, Partial<Record<Act, number>>>>;
  /** What was seen to be wrong before riding, until it is put right. */
  wrong: readonly Part[];
  /** What this one does not have: with a drum in front, there is no fluid for the brakes. */
  without: readonly Timed[];
};

const WEEK = 7;
/** A rider who hardly rides still rides something: without this, nothing would ever be due. */
const SLOWEST = 1;
export const perDay = (ride: Pick<Ride, 'week'>): number => Math.max(SLOWEST, ride.week / WEEK);
/** The kilometres it must have by a day: those that were read, and what it runs since. */
export const kmOn = (ride: Pick<Ride, 'reading' | 'week'>, day: string): number => Math.round(ride.reading.km + Math.max(0, daysFrom(ride.reading.on, day)) * perDay(ride));

export function everyOf(ride: Pick<Ride, 'model' | 'own'>, part: Timed, act: Act): Every | null {
  const rule = MAKERS[ride.model][part][act];
  const own = ride.own[part]?.[act];
  return rule ? { ...rule, ...(own ? { km: own } : {}) } : null;
}

export type Due = {
  part: Part;
  act: Act;
  mood: Mood;
  /** Kilometres left; less than none is how many too many. Null when only time counts. */
  km: number | null;
  /** The day it is due, by kilometres or by months, whichever comes first. */
  day: string;
  /** Which of the two that is. */
  by: 'km' | 'time';
  /** How much of the wait is over: 1 is due, and more is late. */
  used: number;
};

/** A tenth more than it should is late; the last fifth of the wait is soon. */
const LATE = 1.1;
const SOON = 0.8;
const moodOf = (used: number): Mood => {
  if (used > LATE) return 'late';
  if (used >= 1) return 'now';
  return used >= SOON ? 'soon' : 'fine';
};

type Start = { km: number; on: string };
const byKm = (a: Start, b: Start) => a.km - b.km || a.on.localeCompare(b.on);

/**
 * When this was last done. A new one has also been looked at. Somebody who only wrote down that it was cleaned never said
 * when it was changed: that is counted from the first time they wrote anything. And a motorcycle that has run less than the
 * first wait has not needed it yet: that one is counted from the day it left the shop.
 */
function lastOf(ride: Ride, part: Timed, act: Act, every: Every, today: string): Start | null {
  const mine = ride.done.filter((one) => one.part === part).sort(byKm);
  const last = mine.filter((one) => one.act === act || one.act === 'renew').at(-1) ?? (act === 'renew' ? mine[0] : undefined);
  if (last) return last;
  const now = kmOn(ride, today);
  const wait = every.first ?? every.km ?? NEW_KM;
  return ride.counts && now <= wait ? { km: 0, on: addDays(today, -Math.round(now / perDay(ride))) } : null;
}
/** With fewer than these, what only counts in months is as new as the motorcycle. */
const NEW_KM = 1000;

function dueOf(ride: Ride, part: Timed, act: Act, every: Every, today: string): Due {
  const last = lastOf(ride, part, act, every, today);
  if (!last) return { part, act, mood: 'unknown', km: null, day: today, by: every.km ? 'km' : 'time', used: 1 };
  const now = kmOn(ride, today);
  const wait = last.km === 0 && every.first ? every.first : every.km;
  const left = wait ? last.km + wait - now : null;
  const run = wait ? { used: (now - last.km) / wait, day: addDays(today, Math.ceil(left! / perDay(ride))) } : null;
  const end = every.months ? addMonths(last.on, every.months) : null;
  const time = end ? { used: Math.max(0, daysFrom(last.on, today)) / daysFrom(last.on, end), day: end } : null;
  const timed = Boolean(time && (!run || time.used > run.used));
  const { used, day } = timed ? time! : run!;
  // A counter that was changed for a new one says less than before: then nothing has gone by yet.
  return { part, act, mood: moodOf(used), km: left, day, by: timed ? 'time' : 'km', used: Math.max(0, used) };
}

const PRESSING: Record<Mood, number> = { late: 0, now: 1, unknown: 2, soon: 3, fine: 4 };
const first = (a: Due, b: Due) => PRESSING[a.mood] - PRESSING[b.mood] || b.used - a.used;

/** What each part needs next, the most pressing first. What was seen to be wrong goes before everything. */
export function planOf(ride: Ride, today: string): Due[] {
  const parts = TIMED.filter((part) => !ride.without.includes(part)).map((part) => (['renew', 'look'] as const).flatMap((act) => { const every = everyOf(ride, part, act); return every ? [dueOf(ride, part, act, every, today)] : []; }).sort(first)[0]!);
  const wrong = (part: Part) => ride.wrong.includes(part);
  const seen: Due[] = ride.wrong.map((part) => ({ part, act: parts.find((due) => due.part === part)?.act ?? 'look', mood: 'late', km: null, day: today, by: 'time', used: Infinity }));
  return [...seen, ...parts.filter(({ part }) => !wrong(part)).sort(first)];
}

/** What the 3D motorcycle lights up. */
export const moodsOf = (plan: readonly Due[]): Partial<Record<Part, Mood>> => Object.fromEntries(plan.map(({ part, mood }) => [part, mood]));

const HORIZON = 100;
/** Nobody is told twice in three days: what comes just after goes in the same reminder. */
const TOGETHER = 3;
const MOST_REPEATS = 6;
/** What is already due is on the screen; if it is still not done some days after, the phone says it. */
const AGAIN = 4;
/** The days the phone says so, and what. What comes round every few days is said again, also when nobody writes down that it was done. */
export function tellDays(ride: Ride, today: string): { day: string; parts: Part[] }[] {
  const all = planOf(ride, today).filter(({ part, mood }) => mood !== 'unknown' && !ride.wrong.includes(part)).flatMap(({ part, act, mood, day: due }) => {
    const every = everyOf(ride, part as Timed, act)!;
    const day = mood === 'late' || mood === 'now' ? addDays(today, AGAIN) : due;
    const wait = Math.max(1, Math.round(Math.min(every.km ? every.km / perDay(ride) : Infinity, every.months ? every.months * 30 : Infinity)));
    return Array.from({ length: MOST_REPEATS }, (_, i) => ({ part, day: addDays(day, i * wait) }));
  }).filter(({ day }) => day > today && daysFrom(today, day) <= HORIZON).sort((a, b) => a.day.localeCompare(b.day));
  return all.reduce<{ day: string; parts: Part[] }[]>((days, { part, day }) => {
    const last = days.at(-1);
    if (last && daysFrom(last.day, day) <= TOGETHER) { if (!last.parts.includes(part)) last.parts.push(part); return days; }
    return [...days, { day, parts: [part] }];
  }, []);
}

/** Written as if it had been done some days ago: the kilometres it must have had then. */
export const doneAgo = (ride: Ride, part: Part, act: Act, days: number, today: string): Done => ({ part, act, on: addDays(today, -days), km: Math.max(0, kmOn(ride, today) - Math.round(days * perDay(ride))) });
/** Nobody remembers when: it is due now, and from today it is counted. */
export function doneUnknown(ride: Ride, part: Timed, act: Act, today: string): Done {
  const every = everyOf(ride, part, act)!;
  const days = every.km ? Math.round(every.km / perDay(ride)) : (every.months ?? 1) * 31;
  return { part, act, on: addDays(today, -days), km: every.km ? kmOn(ride, today) - every.km : kmOn(ride, today) };
}

/** Petrol: what was paid and at how many kilometres. The volume is written by who looks at the pump. */
export type Fill = { id: string; on: string; km: number; paid: number; volume: number };
export type Burnt = { perKm: number; perUnit: number | null; km: number; times: number; sure: boolean; odd: boolean };
const LEAST_KM = 20;
const SURE = 4;
/** The most and the least a small motorcycle runs on a litre; outside of this, something was written wrong. */
const RUNS = { least: 12, most: 90 };
const LITRES: Record<Unit, number> = { litre: 1, gallon: 3.785 };
export type Unit = 'litre' | 'gallon';
/** How petrol is sold: by the litre in Nicaragua, Costa Rica and Panama; by the gallon in the others. */
export const unitOf = (country: string | null): Unit => (country && ['ni', 'cr', 'pa'].includes(country) ? 'litre' : 'gallon');

/** What each kilometre costs: what was put in one day is what it ran on until the next. */
export function burntOf(fills: readonly Fill[], unit: Unit): Burnt | null {
  const all = [...fills].sort(byKm);
  const [from, to] = [all[0], all.at(-1)];
  const km = from && to ? to.km - from.km : 0;
  if (km < LEAST_KM) return null;
  const used = all.slice(0, -1);
  const sum = (of: 'paid' | 'volume') => used.reduce((total, fill) => total + fill[of], 0);
  const perUnit = used.every(({ volume }) => volume > 0) ? km / sum('volume') : null;
  const perLitre = perUnit ? perUnit / LITRES[unit] : null;
  return { perKm: sum('paid') / km, perUnit, km, times: all.length, sure: all.length >= SURE, odd: Boolean(perLitre && (perLitre < RUNS.least || perLitre > RUNS.most)) };
}

/** The look before riding, in the order one walks round it. */
export const WALK = ['tyres', 'brakes', 'chain', 'oil', 'lights', 'helmet'] as const;
export type Stop = (typeof WALK)[number];
/** With these wrong nobody should ride at all. */
export const GROUNDED: readonly Part[] = ['tyres', 'brakes', 'chain', 'oil'];
