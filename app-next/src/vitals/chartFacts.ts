import type { Tone } from '../engine/dialScene.ts';
import { VITALS as W } from '../words/vitals.ts';
import { averageOf, edgesOf, halfOf, SCALES, written, type Half, type Kind, type Measure, type Person, type Reading } from './vitalsFacts.ts';

/**
 * How it goes, as something that is seen: the pressure as a bar from its lower number to its upper one, and everything else
 * as points. What was measured the same morning is one bar, their average: it is what a doctor looks at, and two minutes
 * apart they would lie one on the other.
 */
export type Period = 'week' | 'month' | 'all';
export const PERIODS: readonly Period[] = ['week', 'month', 'all'];
/** `x` and the ticks go from 0 to 1. `count`: how many readings it stands for. */
export type Item = { key: string; x: number; at: number; half: Half | null; measure: Measure; count: number };
export type Tick = { x: number; text: string };
/** A line across the picture, with its number beside it; what it means is said once, under the picture. */
export type Limit = { at: number; text: string };
/** `slots`: how many bars would fill it, were there one for each time. */
export type Picture = { items: Item[]; ticks: Tick[]; slots: number; low: number; high: number; limits: Limit[] };
export type Sum = { name: string; value: string; count: number };

const DAY_MS = 86_400_000;
const DAYS: Record<'week' | 'month', number> = { week: 7, month: 30 };
const midnight = (at: number): number => { const date = new Date(at); return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(); };
const daysBefore = (from: number, days: number): number => { const date = new Date(from); return new Date(date.getFullYear(), date.getMonth(), date.getDate() - days).getTime(); };
/** Whole days from one midnight to another, whatever the clocks did in between. */
const daysFrom = (from: number, to: number): number => Math.round((midnight(to) - from) / DAY_MS);

/** The first day that is shown, and how many there are. */
function span(readings: readonly Reading[], period: Period, now: number): { from: number; days: number } {
  const today = midnight(now);
  if (period !== 'all') return { from: daysBefore(today, DAYS[period] - 1), days: DAYS[period] };
  const oldest = Math.min(daysBefore(today, DAYS.month - 1), ...readings.map(({ at }) => midnight(at)));
  return { from: oldest, days: daysFrom(oldest, today) + 1 };
}

/** Where in its day a bar stands: the morning to the left, the night to the right. */
const PLACE: Record<Half | 'day', number> = { morning: 0.28, day: 0.5, night: 0.72 };
const WEEK = 7;

/** Things that go together, in the order they came. The phone's own engine does not have Object.groupBy. */
export function groups<T>(all: readonly T[], keyOf: (one: T) => string): Array<[key: string, group: T[]]> {
  const found = new Map<string, T[]>();
  all.forEach((one) => { const key = keyOf(one); const group = found.get(key); if (group) group.push(one); else found.set(key, [one]); });
  return [...found];
}

/** The pressure: a bar for each morning and night of a week, for each day of a month, for each week of longer. */
function bars(readings: readonly Reading[], period: Period, from: number, days: number): Item[] {
  const keyOf = (one: Reading): string => {
    const day = daysFrom(from, one.at);
    if (period === 'all') return `w${Math.floor(day / WEEK)}`;
    return period === 'week' ? `${day} ${halfOf(one.at) ?? 'day'}` : String(day);
  };
  return groups(readings, keyOf).map(([key, group]) => {
    const newest = group[0]!;
    const half = period === 'week' ? halfOf(newest.at) : null;
    const day = daysFrom(from, newest.at);
    const middle = period === 'all' ? Math.floor(day / WEEK) * WEEK + WEEK / 2 : day + PLACE[half ?? 'day'];
    return { key, x: Math.min(1, middle / days), at: newest.at, half, measure: averageOf(group)!, count: group.length };
  });
}
const points = (readings: readonly Reading[], from: number, days: number): Item[] =>
  readings.map((one) => { const day = daysFrom(from, one.at); return { key: one.id, x: (day + (one.at - midnight(one.at)) / DAY_MS) / days, at: one.at, half: halfOf(one.at), measure: one, count: one.of ?? 1 }; });

const MARKS: Record<Exclude<Period, 'week'>, number> = { month: 5, all: 4 };
function ticksOf(period: Period, from: number, days: number): Tick[] {
  if (period === 'week') return Array.from({ length: days }, (_, day) => ({ x: (day + PLACE.day) / days, text: new Date(daysBefore(from, -day)).toLocaleDateString('es', { weekday: 'short' }).replace('.', '') }));
  const count = MARKS[period];
  return Array.from({ length: count }, (_, i) => { const day = Math.round(((days - 1) * i) / (count - 1)); return { x: (day + PLACE.day) / days, text: new Date(daysBefore(from, -day)).toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace('.', '') }; });
}

/** What is always seen of each scale, so that the same height means the same every day. */
const SEEN: Record<Kind, readonly [low: number, high: number, step: number]> = { pressure: [50, 170, 10], sugar: [50, 220, 10], heat: [35.5, 40, 0.5], oxygen: [86, 100, 2] };
/** The lines that matter: from where it is high for this person, and under which it is too little. */
const [WELL, BIT, HIGH]: readonly [Tone, Tone, Tone] = [0, 1, 2];
type Edges = ReturnType<typeof edgesOf>['outer'];
const beginOf = (edges: Edges, tone: Tone): number | undefined => edges[edges.findIndex(([, one]) => one === tone) - 1]?.[0];
const endOf = (edges: Edges, tone: Tone): number | undefined => edges.find(([, one]) => one === tone)?.[0];
export function limitsOf(kind: Kind, person: Person): Limit[] {
  const { outer, inner = [] } = edgesOf(kind, person, { when: 'after' });
  const line = (at: number | undefined, text: (n: string) => string): Limit[] => (at === undefined || !Number.isFinite(at) ? [] : [{ at, text: text(String(at)) }]);
  const lines: Record<Kind, () => Limit[]> = {
    pressure: () => { const lower = beginOf(inner, HIGH); return [...line(beginOf(outer, HIGH), (upper) => W.limits.high(`${upper}/${lower}`)), ...line(lower, () => '')]; },
    sugar: () => [...line(endOf(outer, WELL), W.limits.over), ...line(beginOf(outer, WELL), W.limits.under)],
    heat: () => line(endOf(outer, WELL), W.limits.fever),
    oxygen: () => line(beginOf(outer, BIT), W.limits.under),
  };
  return lines[kind]();
}

export function pictureOf(readings: readonly Reading[], kind: Kind, person: Person, period: Period, now: number): Picture {
  const { from: first, days } = span(readings, period, now);
  const shown = readings.filter(({ at }) => at >= first && at <= now);
  const items = (kind === 'pressure' ? bars(shown, period, first, days) : points(shown, first, days)).sort((a, b) => a.x - b.x);
  const [least, most, step] = SEEN[kind];
  const lows = items.map(({ measure }) => measure.lower ?? measure.upper);
  const highs = items.map(({ measure }) => measure.upper);
  const { min, max } = SCALES[kind];
  return {
    items, ticks: ticksOf(period, first, days), slots: { week: days * 2, month: days, all: Math.ceil(days / WEEK) }[period], limits: limitsOf(kind, person),
    low: Math.max(kind === 'heat' ? min : 0, Math.min(least, Math.floor(Math.min(least, ...lows) / step) * step)), high: Math.min(kind === 'oxygen' ? max : Number.POSITIVE_INFINITY, Math.max(most, Math.ceil(Math.max(most, ...highs) / step) * step)),
  };
}

export const inPeriod = (readings: readonly Reading[], period: Period, now: number): Reading[] => { const { from: first } = span(readings, period, now); return readings.filter(({ at }) => at >= first && at <= now); };

/** What sums them up, for whoever looks at the numbers: a mean where it means something, and the worst where that is what counts. */
export function summaryOf(readings: readonly Reading[], kind: Kind): Sum[] {
  if (readings.length === 0) return [];
  const mean = (name: string, some: readonly Reading[]): Sum[] => { const one = averageOf(some); return one ? [{ name, value: written(one), count: one.of ?? 1 }] : []; };
  const worst = (name: string, pick: (...all: number[]) => number): Sum[] => [{ name, value: written({ kind, upper: pick(...readings.map(({ upper }) => upper)) }), count: readings.length }];
  const lines: Record<Kind, () => Sum[]> = {
    pressure: () => [...mean(W.averages.all, readings), ...mean(W.averages.morning, readings.filter(({ at }) => halfOf(at) === 'morning')), ...mean(W.averages.night, readings.filter(({ at }) => halfOf(at) === 'night'))],
    sugar: () => [...mean(W.averages.before, readings.filter(({ when }) => when === 'before')), ...mean(W.averages.after, readings.filter(({ when }) => when === 'after')), ...mean(W.averages.other, readings.filter(({ when = 'other' }) => when === 'other'))],
    heat: () => worst(W.averages.highest, Math.max),
    oxygen: () => [...mean(W.averages.all, readings), ...worst(W.averages.lowest, Math.min)],
  };
  return lines[kind]();
}
