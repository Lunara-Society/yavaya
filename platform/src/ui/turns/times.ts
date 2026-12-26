/**
 * The arithmetic of a day by appointment (docs/TURNS.md). The same lines work out the free times on the server and on the
 * telephone of whoever is choosing, so that the two never disagree. Spans are of any unit: minutes of a day, or milliseconds.
 */
export type Span = readonly [from: number, to: number];
/** Seven days from Sunday, each with its hours as minutes since midnight. */
export type Week = ReadonlyArray<readonly Span[]>;

/** What is left of the open hours once the busy ones are taken out. */
export function gaps(open: readonly Span[], busy: readonly Span[]): Span[] {
  const taken = [...busy].sort((a, b) => a[0] - b[0]);
  return open.flatMap(([from, to]) => {
    const left: Span[] = [];
    let at = from;
    for (const [start, end] of taken) {
      if (end <= at || start >= to) continue;
      if (start > at) left.push([at, start]);
      at = Math.max(at, end);
    }
    return at < to ? [...left, [at, to] as Span] : left;
  });
}

/**
 * When something of this length can begin. One after another from the start of each gap, so that no useless holes are left
 * between two people; what lasts long is offered every hour, or a morning would have two times to choose from.
 */
export function startsIn(free: readonly Span[], length: number, { from, to }: { from: number; to: number }): number[] {
  const step = Math.min(Math.max(length, from), to);
  return free.flatMap(([start, end]) => { const at: number[] = []; for (let one = start; one + length <= end; one += step) at.push(one); return at; });
}

export const fits = (free: readonly Span[], start: number, length: number): boolean => free.some(([from, to]) => start >= from && start + length <= to);

const DAY = 1440;
/** Hours that can be true: inside the day, in order and without stepping on each other. */
export function isWeek(value: unknown): value is Week {
  return Array.isArray(value) && value.length === 7 && value.every((day) => Array.isArray(day) && day.every((span, i) =>
    Array.isArray(span) && span.length === 2 && span.every((at) => Number.isInteger(at) && at >= 0 && at <= DAY) && span[0] < span[1] && (i === 0 || span[0] >= day[i - 1][1])));
}
export const opensSometime = (week: Week): boolean => week.some((day) => day.length > 0);

/** "13:30" from the minutes of a day, and back. Matches "8:05" and "24:00"; rejects "8" and "25:00". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%5B01%5D%3F%5Cd%7C2%5B0-4%5D%29%3A%28%5B0-5%5D%5Cd%29%24 */
const CLOCK = /^([01]?\d|2[0-4]):([0-5]\d)$/;
export const clockOf = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
export function minutesOf(clock: string): number | null {
  const said = CLOCK.exec(clock.trim());
  const at = said ? Number(said[1]) * 60 + Number(said[2]) : NaN;
  return at <= DAY ? at : null;
}
