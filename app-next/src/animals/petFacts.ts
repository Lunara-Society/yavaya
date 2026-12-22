/**
 * What a dog or a cat needs next, by its age and by what it has been given. The rules, and where each one comes from, are in
 * docs/animales/PET-HEALTH.md: vaccines as the world's small-animal vets say (WSAVA, 2024), worms as the council for the
 * tropics does (TroCCAP). They tell when to ask a vet, never what to give.
 *
 * Days are written "2026-12-22": a day of somebody's calendar, without hours or time zones.
 */
export type Species = 'dog' | 'cat';
export type Shot = 'core' | 'rabies' | 'worms';
export type Given = { what: Shot; on: string };
export type Health = {
  species: Species;
  born: string;
  given: readonly Given[];
  /** It was already grown when it was written down, and had had vaccines. */
  before: boolean;
  /** Months between one deworming and the next, once it is grown. */
  often: 1 | 3;
};

export type Why = 'first' | 'again' | 'half' | 'year' | 'grown' | 'second' | 'when' | 'start' | 'fortnight' | 'month' | 'quarter';
export type State = 'late' | 'now' | 'soon' | 'later';
/** Not before `from`; best not after `by`. */
export type Step = { what: Shot; why: Why; from: string; by: string; state: State };

const DAY_MS = 86_400_000;
const NOON = 12;
const WEEK = 7;
/** The first series: from 6 to 8 weeks old, then every 3 or 4 weeks until one is given at 16 weeks or later, and once more at 26. */
const CORE = { from: 6 * WEEK, by: 8 * WEEK, soonest: 3 * WEEK, latest: 4 * WEEK, until: 16 * WEEK, half: 26 * WEEK, halfBy: 30 * WEEK };
const RABIES = { from: 12 * WEEK, by: 16 * WEEK };
/** After half a year without the next one, a series is begun again. */
const FORGOTTEN = 26 * WEEK;
const YEAR = 12;
const WORMS: Record<Species, { from: number; every: number; until: number }> = { dog: { from: 2 * WEEK, every: 2 * WEEK, until: 8 * WEEK }, cat: { from: 3 * WEEK, every: 2 * WEEK, until: 10 * WEEK } };
/** Until this age it is dewormed every month, whatever is chosen for later. */
const YOUNG = 26 * WEEK;
const SOON = 14;
/** A vet has to be found and paid: vaccines are announced some days before. */
const NOTICE: Record<Shot, number> = { core: 3, rabies: 3, worms: 0 };

export const keyOf = (date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export function dateOf(key: string): Date {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number);
  return new Date(year, month - 1, day, NOON);
}
export const addDays = (key: string, days: number): string => { const date = dateOf(key); date.setDate(date.getDate() + days); return keyOf(date); };
/** The same day some months on; the last day of the month when it has no such day. */
export function addMonths(key: string, months: number): string {
  const date = dateOf(key);
  const last = new Date(date.getFullYear(), date.getMonth() + months + 1, 0, NOON);
  return keyOf(new Date(last.getFullYear(), last.getMonth(), Math.min(date.getDate(), last.getDate()), NOON));
}
export const daysFrom = (from: string, to: string): number => Math.round((dateOf(to).getTime() - dateOf(from).getTime()) / DAY_MS);
const later = (a: string, b: string): string => (a > b ? a : b);

const stateOf = (from: string, by: string, today: string): State => {
  if (by < today) return 'late';
  if (from <= today) return 'now';
  return daysFrom(today, from) <= SOON ? 'soon' : 'later';
};

type Next = Omit<Step, 'what' | 'state'>;
const at = (why: Why, day: string): Next => ({ why, from: day, by: day });
const given = (pet: Health, what: Shot): string[] => pet.given.filter((one) => one.what === what).map((one) => one.on).sort();

function core(pet: Health, today: string): Next {
  const age = (day: string) => daysFrom(pet.born, day);
  const doses = given(pet, 'core');
  const last = doses.at(-1);
  if (!last) return age(today) < CORE.until ? { why: 'first', from: addDays(pet.born, CORE.from), by: addDays(pet.born, CORE.by) } : at(pet.before ? 'when' : 'grown', today);
  const forgotten = daysFrom(last, today) > FORGOTTEN;
  const again = { from: addDays(last, CORE.soonest), by: addDays(last, CORE.latest) };
  if (age(last) < CORE.until) return forgotten ? at('grown', today) : { why: 'again', ...again };
  if (doses.filter((day) => age(day) >= CORE.until).length > 1 || pet.before) return at('year', addMonths(last, YEAR));
  if (age(last) < CORE.half) return { why: 'half', from: later(addDays(pet.born, CORE.half), addDays(last, CORE.latest)), by: later(addDays(pet.born, CORE.halfBy), addDays(last, 2 * CORE.latest)) };
  // Grown, and this was its first: some vaccines only hold with a second one soon after.
  return forgotten ? at('year', addMonths(last, YEAR)) : { why: 'second', ...again };
}

function rabies(pet: Health, today: string): Next {
  const last = given(pet, 'rabies').at(-1);
  const first = { from: addDays(pet.born, RABIES.from), by: addDays(pet.born, RABIES.by) };
  if (!last) return daysFrom(pet.born, today) < RABIES.by ? { why: 'first', ...first } : at(pet.before ? 'when' : 'first', today);
  // Given in a campaign before it was three months old: it does not count yet.
  if (last < first.from) return { why: 'again', from: later(first.from, addDays(last, CORE.latest)), by: later(first.by, addDays(last, CORE.latest)) };
  return at('year', addMonths(last, YEAR));
}

function worms(pet: Health, today: string): Next {
  const { from, every, until } = WORMS[pet.species];
  const last = given(pet, 'worms').at(-1);
  if (!last) return at('start', later(addDays(pet.born, from), today));
  const age = daysFrom(pet.born, last);
  if (age + every <= until) return at('fortnight', addDays(last, every));
  return pet.often === 1 || age < YOUNG ? at('month', addMonths(last, 1)) : at('quarter', addMonths(last, pet.often));
}

const NEXT: Record<Shot, (pet: Health, today: string) => Next> = { core, rabies, worms };
export const SHOTS = Object.keys(NEXT) as Shot[];

const PRESSING: Record<State, number> = { late: 0, now: 1, soon: 2, later: 2 };
/** The next thing of each kind, the most pressing first and then as the days bring them. */
export function planOf(pet: Health, today: string): Step[] {
  return SHOTS.map((what) => { const next = NEXT[what](pet, today); return { what, ...next, state: stateOf(next.from, next.by, today) }; })
    .sort((a, b) => PRESSING[a.state] - PRESSING[b.state] || a.from.localeCompare(b.from));
}

/** The day the phone says so, or null when it is already time and the screen says it. */
export function tellOn(step: Step, today: string): string | null {
  return step.from <= today ? null : later(addDays(step.from, -NOTICE[step.what]), addDays(today, 1));
}

export type Unit = 'week' | 'month' | 'year';
/** Whole months between two days, as birthdays are counted. */
function monthsFrom(from: string, to: string): number {
  const [a, b] = [dateOf(from), dateOf(to)];
  return (b.getFullYear() - a.getFullYear()) * YEAR + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0);
}
/** Said as people do: a puppy's age in weeks, a young one's in months, and then in years. */
export function ageOf(born: string, today: string): { n: number; unit: Unit } {
  const days = Math.max(0, daysFrom(born, today));
  const months = monthsFrom(born, today);
  if (days < 12 * WEEK) return { n: Math.floor(days / WEEK), unit: 'week' };
  return months < 2 * YEAR ? { n: months, unit: 'month' } : { n: Math.floor(months / YEAR), unit: 'year' };
}
export const bornFrom = (n: number, unit: Unit, today: string): string => (unit === 'week' ? addDays(today, -n * WEEK) : addMonths(today, unit === 'month' ? -n : -n * YEAR));

type Span = { n: number; unit: Unit };
const run = (from: number, to: number, unit: Unit): Span[] => Array.from({ length: to - from + 1 }, (_, i) => ({ n: from + i, unit }));
/** The ages somebody can say, on one ruler: a newborn's weeks, a young one's months, an old one's years. */
export const AGES: readonly Span[] = [...run(1, 11, 'week'), ...run(3, 23, 'month'), ...run(2, 20, 'year')];
/** How long ago something was given, on another. */
export const AGO: readonly (Span & { unit: 'week' | 'month' })[] = [...run(2, 8, 'week'), ...run(2, 36, 'month')] as (Span & { unit: 'week' | 'month' })[];
/** Where an age stands on its ruler. */
export function ageStop(born: string, today: string): number {
  const { n, unit } = ageOf(born, today);
  const same = AGES.findIndex((age) => age.unit === unit && age.n >= n);
  return same < 0 ? AGES.length - 1 : same;
}

/** How much of the wait is over, from the last one (or from its birth) to the next: 0 to 1. */
export function waited(pet: Health, step: Step, today: string): number {
  const start = given(pet, step.what).at(-1) ?? pet.born;
  const whole = daysFrom(start, step.from);
  return whole <= 0 ? 1 : Math.max(0, Math.min(1, daysFrom(start, today) / whole));
}

/** What to dial from abroad, and how many digits a phone has at home. */
const CALLING: Record<string, { code: string; digits: number }> = {
  ni: { code: '505', digits: 8 }, gt: { code: '502', digits: 8 }, sv: { code: '503', digits: 8 }, hn: { code: '504', digits: 8 },
  cr: { code: '506', digits: 8 }, pa: { code: '507', digits: 8 }, bz: { code: '501', digits: 7 },
};
export const hasHome = (country: string): boolean => country in CALLING;
/** Everything that is not a digit. Matches the "+" and the space of "+505 8888"; never matches "8". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CD */
const NOT_DIGITS = /\D/g;

/** What the collar's code opens: a message to the family, on the app everybody has. Without knowing the country, a call. */
export function linkFor(phone: string, country: string | null): string {
  const digits = phone.replace(NOT_DIGITS, '');
  const home = country ? CALLING[country] : undefined;
  if (home && digits.length <= home.digits) return `https://wa.me/${home.code}${digits}`;
  const whole = Object.values(CALLING).some(({ code, digits: own }) => digits.startsWith(code) && digits.length === code.length + own);
  return phone.trim().startsWith('+') || whole ? `https://wa.me/${digits}` : `tel:${digits}`;
}
