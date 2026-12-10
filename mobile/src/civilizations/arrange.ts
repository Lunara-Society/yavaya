/* eslint-disable ts-patterns/no-magic-numbers -- the ARRANGE table names every weight; the rest are time units (a day, an hour, a minute) and halving */
import { CIVILIZATIONS, civilizationById, civilizationOfLive, type CivilizationId } from './registry.ts';

/**
 * Intelligent spatial organization (Omnis II). Pure, so it is tested.
 *
 * The ring keeps every civilization in the same place every visit: people
 * find things by where they are, and moving the furniture would cost more
 * than it saves. What adapts is emphasis and where the wheel opens:
 * - the places a member uses most stand larger, toward the front;
 * - the rest recede a little (still one swipe or one tap away, and all
 *   sixteen stay in Search and the district list);
 * - the wheel opens turned to the most relevant place;
 * - a place with real activity in the last day is lifted, so new
 *   opportunities are visible without anything being invented.
 *
 * Usage stays on the phone (see civilizations/usage.ts) and fades: what a
 * member did a month ago counts for little.
 */

export const ARRANGE = {
  /** Days for a visit's weight to halve. */
  halfLifeDays: 14,
  /** How many places stand at full size. */
  front: 6,
  /** Size of a receding place, relative to a front one. */
  backScale: 0.8,
  /** Weight of real activity against one recent visit, per doubling of events. */
  activityWeight: 0.6,
  /** Below this total usage the member is new: the essentials lead. */
  newMember: 2,
} as const;

/** Places that lead for a new member: the ones people come to Yavaya for first. */
const ESSENTIALS: readonly CivilizationId[] = ['mercadito', 'services', 'work', 'movilidad'];

const DAY_MS = 86_400_000;

/** A visit's stored weight, and when it was last updated. */
export type Usage = Partial<Record<CivilizationId, { score: number; at: number }>>;

/** A stored weight brought to `now`: it halves every half-life. */
export function decayed(entry: { score: number; at: number } | undefined, now: number): number {
  if (!entry) return 0;
  const days = Math.max(0, now - entry.at) / DAY_MS;
  return entry.score * 0.5 ** (days / ARRANGE.halfLifeDays);
}

/** One more visit to a place. */
export function recordVisit(usage: Usage, id: CivilizationId, now: number): Usage {
  return { ...usage, [id]: { score: decayed(usage[id], now) + 1, at: now } };
}

/** Real events of the last day per civilization, from `/api/live` items. Events older than the window are ignored. */
export function activityOf(items: readonly { district?: string | null; at?: string }[], now: number, windowHours = 24): Partial<Record<CivilizationId, number>> {
  const since = now - windowHours * 3_600_000;
  return items.reduce<Partial<Record<CivilizationId, number>>>((acc, item) => {
    const civ = civilizationOfLive(item.district);
    const at = item.at ? Date.parse(item.at) : Number.NaN;
    if (!civ || !Number.isFinite(at) || at < since || at > now + 60_000) return acc;
    return { ...acc, [civ.id]: (acc[civ.id] ?? 0) + 1 };
  }, {});
}

/**
 * Real events of the last day for one district screen: a civilization counts its own live
 * districts (Movilidad counts YavayaGo too); a wing such as YavayaGo counts only itself.
 */
export function todayFor(items: readonly { district?: string | null; at?: string }[], districtId: string, now: number, windowHours = 24): number {
  const own = civilizationById(districtId)?.live ?? [districtId];
  const since = now - windowHours * 3_600_000;
  return items.filter((item) => {
    const at = item.at ? Date.parse(item.at) : Number.NaN;
    return Boolean(item.district) && own.includes(item.district as string) && Number.isFinite(at) && at >= since && at <= now + 60_000;
  }).length;
}

export type Arrangement = {
  /** Per civilization (registry order): 1 at the front, `backScale` receding. */
  scale: readonly number[];
  /** Index (registry order) of the place the wheel should open on. */
  lead: number;
  /** Per civilization: real events in the last day (0 when none). */
  activity: readonly number[];
};

/** The arrangement for a member's usage and the day's real activity. */
export function arrange(usage: Usage, activity: Partial<Record<CivilizationId, number>>, now: number): Arrangement {
  const visits = CIVILIZATIONS.map((c) => decayed(usage[c.id], now));
  const total = visits.reduce((a, b) => a + b, 0);
  const isNew = total < ARRANGE.newMember;
  const counts = CIVILIZATIONS.map((c) => activity[c.id] ?? 0);
  const scores = CIVILIZATIONS.map((c, i) => {
    const essential = ESSENTIALS.includes(c.id) ? 1 : 0;
    const habit = isNew ? essential : visits[i];
    return habit + ARRANGE.activityWeight * Math.log2(1 + counts[i]);
  });
  // Rank by score; ties keep the owner's order, so the result never flickers.
  const ranked = scores.map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s || a.i - b.i);
  const front = new Set(ranked.slice(0, ARRANGE.front).map((r) => r.i));
  return {
    scale: CIVILIZATIONS.map((_, i) => (front.has(i) ? 1 : ARRANGE.backScale)),
    lead: ranked[0].i,
    activity: counts,
  };
}
