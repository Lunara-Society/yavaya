import type { DialLook, Stretch, Tone } from '../engine/dialScene.ts';
import { dayKey } from '../salud/careFacts.ts';
import type { MeaningKey, SignsKey } from '../words/vitals.ts';

/**
 * What a reading means, for whom, and what to do next. It names no illness and decides no treatment: every limit here was
 * read in a source that docs/salud/VITALS.md quotes, and none is changed without reading one.
 */
export type Kind = 'pressure' | 'sugar' | 'heat' | 'oxygen';
export const KINDS: readonly Kind[] = ['pressure', 'sugar', 'heat', 'oxygen'];
/** From 13 on; expecting, or gave birth within the year; 1 to 12; 3 to 12 months; up to 3 months. */
export type Who = 'adult' | 'pregnant' | 'child' | 'baby' | 'newborn';
export type Has = 'diabetes' | 'heart';
/** `known`: they were asked how old and what they have. Until then nothing is told: what is fine for one is an emergency for another. */
export type Person = { id: string; name: string; who: Who; has: readonly Has[]; known?: true };
/** When the sugar was measured: before eating, two hours after, or at another time. */
export type When = 'before' | 'after' | 'other';
export type Place = 'armpit' | 'mouth' | 'forehead' | 'ear' | 'rectal';
/** What a sugar meter writes instead of a number: more than it can measure, or less. */
export type Beyond = 'HI' | 'LO';
/** `upper` is the only number of what has one. `of`: how many were measured for it, when it is their average. */
export type Measure = { kind: Kind; upper: number; lower?: number; pulse?: number; when?: When; place?: Place; of?: number; beyond?: Beyond };
export type Reading = Measure & { id: string; person: string; at: number };

export const ME = 'yo';
export type Book = { people: readonly Person[]; readings: readonly Reading[] };
export const EMPTY_BOOK: Book = { people: [{ id: ME, name: '', who: 'adult', has: [] }], readings: [] };

/** The face of the dial for each kind, and what can be believed of what was heard. */
type Scale = { min: number; max: number; marks: number; between: number; least: number; most: number; decimals: number };
export const SCALES: Record<Kind, Scale> = {
  pressure: { min: 40, max: 220, marks: 9, between: 4, least: 50, most: 280, decimals: 0 },
  sugar: { min: 40, max: 400, marks: 9, between: 4, least: 20, most: 600, decimals: 0 },
  heat: { min: 34, max: 42, marks: 8, between: 5, least: 30, most: 43, decimals: 1 },
  oxygen: { min: 80, max: 100, marks: 10, between: 2, least: 50, most: 100, decimals: 0 },
};
/** The lower number of the pressure. */
export const LOWER = { least: 20, most: 200 };

const [LOW, WELL, BIT, HIGH, DANGER, PLAIN]: readonly [Tone, Tone, Tone, Tone, Tone, Tone] = [-1, 0, 1, 2, 3, 4];
const END = Number.POSITIVE_INFINITY;
/** Each stretch goes up to its number and does not take it in: [140, BIT] is "until 139". */
type Edge = readonly [to: number, tone: Tone];
type Edges = { outer: readonly Edge[]; inner?: readonly Edge[] };

const NOT_JUDGED: readonly Edge[] = [[END, PLAIN]];
const PRESSURE: Record<'adult' | 'risk' | 'pregnant' | 'child', Edges> = {
  adult: { outer: [[90, LOW], [120, WELL], [140, BIT], [181, HIGH], [END, DANGER]], inner: [[60, LOW], [80, WELL], [90, BIT], [121, HIGH], [END, DANGER]] },
  risk: { outer: [[90, LOW], [120, WELL], [130, BIT], [181, HIGH], [END, DANGER]], inner: [[60, LOW], [80, WELL], [121, HIGH], [END, DANGER]] },
  pregnant: { outer: [[90, LOW], [140, WELL], [160, HIGH], [END, DANGER]], inner: [[60, LOW], [90, WELL], [110, HIGH], [END, DANGER]] },
  child: { outer: NOT_JUDGED, inner: NOT_JUDGED },
};
/** Until where the sugar is well, and until where it is only a little high. */
type Target = readonly [well: number, bit: number];
const TARGETS: Record<'diabetes' | 'none' | 'pregnant', Record<When, Target>> = {
  diabetes: { before: [131, 180], after: [180, 240], other: [180, 240] },
  none: { before: [100, 126], after: [180, 200], other: [180, 200] },
  pregnant: { before: [96, 126], after: [121, 200], other: [141, 200] },
};
const SUGAR = { least: 55, low: 70, danger: 300 };
const HEAT = { cold: 35, adult: 39.4, child: 39, most: 40.5, pregnant: 38 };
/** From where it is a fever, by where it was measured. */
const FEVER: Record<Place, number> = { armpit: 37.2, forehead: 37.2, mouth: 37.5, ear: 38, rectal: 38 };
const OXYGEN: readonly Edge[] = [[89, DANGER], [93, HIGH], [95, BIT], [END, WELL]];
/** Children are measured in the armpit nearly always, and adults too. */
export const USUAL: Place = 'armpit';

const isBaby = ({ who }: Person): boolean => who === 'baby' || who === 'newborn';

function pressureEdges({ who, has }: Person): Edges {
  if (who === 'pregnant') return PRESSURE.pregnant;
  if (who !== 'adult') return PRESSURE.child;
  return has.length > 0 ? PRESSURE.risk : PRESSURE.adult;
}
function sugarEdges(person: Person, when: When): Edges {
  if (isBaby(person)) return { outer: [[SUGAR.low, DANGER], [END, PLAIN]] };
  const [well, bit] = TARGETS[person.who === 'pregnant' ? 'pregnant' : sugarOf(person)][when];
  return { outer: [[SUGAR.least, DANGER], [SUGAR.low, LOW], [well, WELL], [bit, BIT], [SUGAR.danger, HIGH], [END, DANGER]] };
}
const sugarOf = ({ has }: Person): 'diabetes' | 'none' => (has.includes('diabetes') ? 'diabetes' : 'none');
function heatEdges({ who }: Person, place: Place): Edges {
  const fever = FEVER[place];
  const above: Record<Who, readonly Edge[]> = {
    adult: [[HEAT.adult, BIT], [HEAT.most, HIGH], [END, DANGER]],
    pregnant: [[Math.max(HEAT.pregnant, fever), BIT], [END, DANGER]],
    child: [[HEAT.child, BIT], [HEAT.most, HIGH], [END, DANGER]],
    baby: [[HEAT.child, BIT], [END, DANGER]],
    newborn: [[END, DANGER]],
  };
  return { outer: [[HEAT.cold, DANGER], [fever, WELL], ...above[who]] };
}

export function edgesOf(kind: Kind, person: Person, { when = 'other', place = USUAL }: Pick<Measure, 'when' | 'place'> = {}): Edges {
  const all: Record<Kind, () => Edges> = {
    pressure: () => pressureEdges(person),
    sugar: () => sugarEdges(person, when),
    heat: () => heatEdges(person, place),
    oxygen: () => ({ outer: OXYGEN }),
  };
  return all[kind]();
}

/** Where a number stands on its scale, 0 to 1. What is beyond it stands at its end. */
export const partOf = (kind: Kind, n: number): number => { const { min, max } = SCALES[kind]; return Math.max(0, Math.min(1, (n - min) / (max - min))); };

/** The dial's face for somebody: the same marks for all, and the stretches that are theirs. */
export function lookOf(kind: Kind, person: Person, told: Pick<Measure, 'when' | 'place'> = {}): DialLook {
  const { marks, between } = SCALES[kind];
  const { outer, inner } = edgesOf(kind, person, told);
  const laid = (edges: readonly Edge[]): Stretch[] => edges.map(([to, tone]) => ({ to: to === END ? 1 : partOf(kind, to), tone }));
  return { marks, between, outer: laid(outer), ...(inner ? { inner: laid(inner) } : {}) };
}

const toneIn = (edges: readonly Edge[], n: number): Tone => (edges.find(([to]) => n < to) ?? edges.at(-1)!)[1];
/** Of two numbers, the one that worries. A low one only counts when the other is not high. */
const worst = (a: Tone, b: Tone): Tone => (Math.max(a, b) > WELL ? Math.max(a, b) : Math.min(a, b)) as Tone;

export function toneOf(measure: Measure, person: Person): Tone {
  const { outer, inner } = edgesOf(measure.kind, person, measure);
  const upper = toneIn(outer, measure.upper);
  return inner && measure.lower !== undefined ? worst(upper, toneIn(inner, measure.lower)) : upper;
}

const NAMES: Record<string, string> = { [LOW]: 'low', [WELL]: 'well', [BIT]: 'bit', [HIGH]: 'high', [DANGER]: 'danger', [PLAIN]: 'plain' };
/** High for anybody, and not only for whoever has diabetes or a bad heart. */
const FOR_ALL = { upper: 140, lower: 90 };
const highForAll = ({ upper, lower = 0 }: Measure): boolean => upper >= FOR_ALL.upper || lower >= FOR_ALL.lower;

/** What sets this one apart from the plain meaning of its tone. */
const SPECIAL: Record<Kind, (measure: Measure, person: Person, tone: Tone) => string | null> = {
  pressure: (measure, { who, has }, tone) => {
    if (who === 'pregnant' && tone !== LOW) return 'pregnant';
    return tone === HIGH && has.length > 0 && !highForAll(measure) ? 'risk' : null;
  },
  sugar: ({ upper }, person, tone) => {
    if (upper < SUGAR.low) return isBaby(person) ? 'baby' : null;
    if (tone !== BIT && tone !== HIGH) return null;
    if (person.who === 'pregnant') return 'pregnant';
    return sugarOf(person) === 'none' ? 'new' : null;
  },
  heat: ({ upper }, { who }, tone) => (upper < HEAT.cold || tone === WELL || who === 'adult' ? null : who),
  oxygen: () => null,
};

/** So long after a reading that worried, another one says whether it still does. */
const AGAIN_MS = 3_600_000;
const SECOND: ReadonlySet<MeaningKey> = new Set(['pressure-danger', 'sugar-danger', 'oxygen-danger', 'oxygen-high']);

/** What it means for this person. `before`: the last one of the same kind, if there was one. */
export function meaningOf(reading: Reading, person: Person, before?: Reading): { tone: Tone; key: MeaningKey } {
  const { kind, upper } = reading;
  const tone = toneOf(reading, person);
  const special = SPECIAL[kind](reading, person, tone);
  const names: Partial<Record<Kind, string>> = { ...(kind === 'sugar' && tone === DANGER && upper < SUGAR.least ? { sugar: 'least' } : {}), ...(kind === 'heat' && upper < HEAT.cold ? { heat: 'cold' } : {}) };
  const base = special === 'baby' && kind === 'sugar' ? 'low' : (names[kind] ?? NAMES[tone]!);
  const key = [kind, base, special].filter(Boolean).join('-') as MeaningKey;
  const still = SECOND.has(key) && before !== undefined && before.kind === kind && reading.at - before.at <= AGAIN_MS && toneOf(before, person) === tone;
  return { tone, key: still ? (`${key}-again` as MeaningKey) : key };
}

/** What the page offers after it is told. */
export type Plan = {
  /** Measured again after so many minutes, before anything else is decided. */
  again?: number;
  /** With any of these nobody waits. */
  signs?: SignsKey;
  /** It is an emergency by itself: the number is the button. */
  call?: true;
  /** Somebody should see it today: where that is, is the button. */
  today?: true;
  /** Something sweet, fifteen minutes, and measured again. */
  sweet?: true;
  dengue?: true;
  /** A week of mornings and nights is what the doctor will ask for. */
  week?: true;
};
const FEVERISH = { signs: 'fever', dengue: true } as const;
export const PLANS: Partial<Record<MeaningKey, Plan>> = {
  'pressure-bit': { week: true },
  'pressure-high': { week: true },
  'pressure-high-risk': { week: true },
  'pressure-high-pregnant': { today: true, signs: 'pregnant' },
  'pressure-danger': { again: 1, signs: 'pressure' },
  'pressure-danger-again': { today: true, signs: 'pressure' },
  'pressure-danger-pregnant': { call: true, signs: 'pregnant' },
  'sugar-least': { sweet: true, signs: 'faint' },
  'sugar-low': { sweet: true, signs: 'faint' },
  'sugar-low-baby': { call: true },
  'sugar-high': { signs: 'acid' },
  'sugar-danger': { again: 1, signs: 'acid' },
  'sugar-danger-again': { call: true, signs: 'acid' },
  'heat-cold': { call: true },
  'heat-bit': FEVERISH, 'heat-high': { ...FEVERISH, today: true }, 'heat-bit-pregnant': FEVERISH, 'heat-bit-child': FEVERISH, 'heat-high-child': { ...FEVERISH, today: true }, 'heat-bit-baby': FEVERISH,
  'heat-danger': { ...FEVERISH, call: true },
  'heat-danger-pregnant': { ...FEVERISH, call: true },
  'heat-danger-child': { ...FEVERISH, call: true },
  'heat-danger-baby': { ...FEVERISH, call: true },
  'heat-danger-newborn': { call: true, signs: 'fever' },
  'oxygen-bit': { again: 1, signs: 'air' },
  'oxygen-high': { again: 1, signs: 'air' },
  'oxygen-high-again': { today: true, signs: 'air' },
  'oxygen-danger': { again: 1, signs: 'air' },
  'oxygen-danger-again': { call: true, signs: 'air' },
};
/** What follows something sweet. */
export const SWEET_MIN = 15;
/** Between one and the next, and how long somebody rests before the first. */
export const BETWEEN_MIN = 1;
export const REST_MIN = 5;

/** As it is written: "128/82", "38.5". */
export function written({ kind, upper, lower, beyond }: Pick<Measure, 'kind' | 'upper' | 'lower' | 'beyond'>): string {
  if (beyond) return beyond;
  const first = upper.toFixed(SCALES[kind].decimals);
  return lower === undefined ? first : `${first}/${lower}`;
}

const mean = (all: readonly number[]): number => all.reduce((sum, n) => sum + n, 0) / all.length;
/** Several of one kind as one: what counts for a doctor is their average, not the last. Null when there are none. */
export function averageOf(measures: readonly Measure[]): Measure | null {
  const [first] = measures;
  if (!first) return null;
  const { decimals } = SCALES[first.kind];
  const round = (n: number) => Number(n.toFixed(decimals));
  const lowers = measures.flatMap(({ lower }) => (lower === undefined ? [] : [lower]));
  const pulses = measures.flatMap(({ pulse }) => (pulse === undefined ? [] : [pulse]));
  return {
    kind: first.kind, upper: round(mean(measures.map(({ upper }) => upper))), of: measures.reduce((sum, { of = 1 }) => sum + of, 0),
    ...(lowers.length ? { lower: Math.round(mean(lowers)) } : {}), ...(pulses.length ? { pulse: Math.round(mean(pulses)) } : {}),
    ...(first.when ? { when: first.when } : {}), ...(first.place ? { place: first.place } : {}),
  };
}

/** Enough for some years of two a day, and still a small file. */
const MOST_KEPT = 3000;
export const kept = (book: Book, reading: Reading): Book => ({ ...book, readings: [reading, ...book.readings].sort((a, b) => b.at - a.at).slice(0, MOST_KEPT) });
/** One person's readings of one kind, the newest first. */
export const readingsOf = (book: Book, person: string, kind: Kind): Reading[] => book.readings.filter((one) => one.person === person && one.kind === kind);

const NOON = 12;
/** Nobody who is up at three has begun the day. */
const DAWN = 4;
const EVENING = 17;
export type Half = 'morning' | 'night';
/** Whether it was measured in the morning or at night; in the middle of the day, neither. */
export function halfOf(at: number): Half | null {
  const hour = new Date(at).getHours();
  if (hour >= DAWN && hour < NOON) return 'morning';
  return hour >= EVENING || hour < DAWN ? 'night' : null;
}

/** "A week for the doctor": seven days, morning and night. */
export type Week = { person: string; from: string };
export const WEEK_DAYS = 7;
export type Slot = { half: Half; done: boolean };
export type WeekDay = { date: Date; past: boolean; today: boolean; slots: readonly [Slot, Slot] };
const dateOf = (day: string): Date => { const [year = 0, month = 1, date = 1] = day.split('-').map(Number); return new Date(year, month - 1, date, NOON); };
/** After midnight it is still last night. */
const nightDay = (at: number): string => { const date = new Date(at); return dayKey(date.getHours() < DAWN ? new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1) : date); };
export function weekOf(week: Week, readings: readonly Reading[], now: Date): WeekDay[] {
  const mine = readings.filter(({ person, kind }) => person === week.person && kind === 'pressure').map(({ at }) => `${nightDay(at)} ${halfOf(at)}`);
  const first = dateOf(week.from);
  const today = dayKey(now);
  return Array.from({ length: WEEK_DAYS }, (_, i) => {
    const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i, NOON);
    const day = dayKey(date);
    const slot = (half: Half): Slot => ({ half, done: mine.includes(`${day} ${half}`) });
    return { date, past: day < today, today: day === today, slots: [slot('morning'), slot('night')] };
  });
}
export const weekDone = (days: readonly WeekDay[]): number => days.flatMap(({ slots }) => slots).filter(({ done }) => done).length;
/** The readings a week is made of. */
export const inWeek = (week: Week, readings: readonly Reading[]): Reading[] => {
  const from = dateOf(week.from);
  const [start, end] = [0, WEEK_DAYS].map((days) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + days, DAWN).getTime()) as [number, number];
  return readings.filter(({ person, kind, at }) => person === week.person && kind === 'pressure' && at >= start && at < end);
};
