/**
 * The moon, worked out on the phone without a connection: when each phase falls, how it looks on a given
 * night from a given town, and when it and the sun come up and go down. The formulas are Jean Meeus's
 * ("Astronomical Algorithms", chapters 47 to 49) and the Astronomical Almanac's low-precision ones; the tests
 * hold them to the United States Naval Observatory's own times.
 */
const DAY_MS = 86_400_000;
const J1970 = 2440587.5;
const J2000 = 2451545;
const CENTURY = 36525;
/** Seconds that clocks run behind the even time of the formulas, these years. */
const DELTA_T = 69.5;
export const MONTH_DAYS = 29.530588861;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const deg = (radians: number) => (radians * 180) / Math.PI;
const sin = (degrees: number) => Math.sin(rad(degrees));
const cos = (degrees: number) => Math.cos(rad(degrees));
const turn = (degrees: number) => ((degrees % 360) + 360) % 360;
const julian = (at: Date) => at.getTime() / DAY_MS + J1970;

export type PhaseName = 'new' | 'first' | 'full' | 'last';
export type PhaseDay = { name: PhaseName; at: Date };
const ORDER: readonly PhaseName[] = ['new', 'first', 'full', 'last'];

/** Each term: its size in days for the new moon, the full moon and the quarters, how many times each angle enters it (M, M', F), and how many times E. */
type Term = readonly [number, number, number, number, number, number, number];
const TERMS: readonly Term[] = [
  [-0.4072, -0.40614, -0.62801, 0, 1, 0, 0], [0.17241, 0.17302, 0.17172, 1, 0, 0, 1], [0.01608, 0.01614, 0.00862, 0, 2, 0, 0],
  [0.01039, 0.01043, 0.00804, 0, 0, 2, 0], [0.00739, 0.00734, 0.00454, -1, 1, 0, 1], [-0.00514, -0.00515, -0.01183, 1, 1, 0, 1],
  [0.00208, 0.00209, 0.00204, 2, 0, 0, 2], [-0.00111, -0.00111, -0.0018, 0, 1, -2, 0], [-0.00057, -0.00057, -0.0007, 0, 1, 2, 0],
  [0.00056, 0.00056, 0.00027, 1, 2, 0, 1], [-0.00042, -0.00042, -0.0004, 0, 3, 0, 0], [0.00042, 0.00042, 0.00032, 1, 0, 2, 1],
  [0.00038, 0.00038, 0.00032, 1, 0, -2, 1], [-0.00024, -0.00024, -0.00034, -1, 2, 0, 1], [0, 0, -0.00028, 2, 1, 0, 2],
];

/** The moment of one phase, counted from the first new moon of 2000: whole numbers are new moons, quarters the rest. */
function phaseAt(k: number): Date {
  const t = k / 1236.85;
  const which = Math.round((((k % 1) + 1) % 1) * 4) % 4;
  const e = 1 - 0.002516 * t - 0.0000074 * t * t;
  const sun = 2.5534 + 29.1053567 * k - 0.0000014 * t * t;
  const moon = 201.5643 + 385.81693528 * k + 0.0107582 * t * t;
  const f = 160.7108 + 390.67050284 * k - 0.0016118 * t * t;
  const node = 124.7746 - 1.56375588 * k + 0.0020672 * t * t;
  const column = [0, 2, 1, 2][which]!;
  const waves = TERMS.reduce((sum, term) => sum + (term[column] as number) * e ** term[6] * sin(term[3] * sun + term[4] * moon + term[5] * f), 0);
  const w = 0.00306 - 0.00038 * e * cos(sun) + 0.00026 * cos(moon) - 0.00002 * cos(moon - sun) + 0.00002 * cos(moon + sun) + 0.00002 * cos(2 * f);
  const quarter = [0, w, 0, -w][which]!;
  const day = 2451550.09766 + MONTH_DAYS * k + 0.00015437 * t * t + waves + quarter - 0.00017 * sin(node);
  return new Date((day - J1970) * DAY_MS - DELTA_T * 1000);
}

/** The phases that come after a moment, in order. */
export function phasesAfter(from: Date, count: number): PhaseDay[] {
  const start = Math.floor(((julian(from) - 2451550.09766) / MONTH_DAYS) * 4) - 2;
  return Array.from({ length: count + 6 }, (_, i) => ({ name: ORDER[(((start + i) % 4) + 4) % 4]!, at: phaseAt((start + i) / 4) }))
    .filter(({ at }) => at > from)
    .slice(0, count);
}

type Sky = { alpha: number; delta: number };
const tilt = (t: number) => 23.439 - 0.013 * t;
function toSky(lambda: number, beta: number, t: number): Sky {
  const e = tilt(t);
  return { alpha: deg(Math.atan2(sin(lambda) * cos(e) - Math.tan(rad(beta)) * sin(e), cos(lambda))), delta: deg(Math.asin(sin(beta) * cos(e) + cos(beta) * sin(e) * sin(lambda))) };
}

function sunAt(at: Date): Sky & { lambda: number } {
  const n = julian(at) - J2000;
  const g = 357.528 + 0.9856003 * n;
  const lambda = turn(280.46 + 0.9856474 * n + 1.915 * sin(g) + 0.02 * sin(2 * g));
  return { lambda, ...toSky(lambda, 0, n / CENTURY) };
}

function moonAt(at: Date): Sky & { lambda: number; beta: number; parallax: number } {
  const t = (julian(at) - J2000) / CENTURY;
  const lambda = turn(218.32 + 481267.881 * t + 6.29 * sin(135 + 477198.87 * t) - 1.27 * sin(259.3 - 413335.36 * t) + 0.66 * sin(235.7 + 890534.22 * t) + 0.21 * sin(269.9 + 954397.74 * t) - 0.19 * sin(357.5 + 35999.05 * t) - 0.11 * sin(186.5 + 966404.03 * t));
  const beta = 5.13 * sin(93.3 + 483202.02 * t) + 0.28 * sin(228.2 + 960400.89 * t) - 0.28 * sin(318.3 + 6003.15 * t) - 0.17 * sin(217.6 - 407332.21 * t);
  const parallax = 0.9508 + 0.0518 * cos(135 + 477198.87 * t) + 0.0095 * cos(259.3 - 413335.36 * t) + 0.0078 * cos(235.7 + 890534.22 * t) + 0.0028 * cos(269.9 + 954397.74 * t);
  return { lambda, beta, parallax, ...toSky(lambda, beta, t) };
}

/** `hours` is what its clocks are ahead of Greenwich: every town of Central America keeps the same all year. */
export type Place = { latitude: number; longitude: number; hours: number };
const HOUR_MS = 3_600_000;
/** When the day of a moment began there. */
export const midnightAt = (at: Date, { hours }: Place): Date => new Date(Math.floor((at.getTime() + hours * HOUR_MS) / DAY_MS) * DAY_MS - hours * HOUR_MS);
/** A moment as the clock on that town's wall says it, for whoever looks from another country: its day and hour are read as if they were local. */
export const clockAt = (at: Date, { hours }: Place): Date => new Date(at.getTime() + hours * HOUR_MS + at.getTimezoneOffset() * 60_000);
/** How far past the south a thing is, in degrees, as the earth turns under it. */
const hourAngle = (at: Date, { longitude }: Place, { alpha }: Sky) => turn(280.46062 + 360.98564737 * (julian(at) - J2000) + longitude - alpha + 180) - 180;
function altitude(at: Date, place: Place, sky: Sky): number {
  const h = hourAngle(at, place, sky);
  return deg(Math.asin(sin(place.latitude) * sin(sky.delta) + cos(place.latitude) * cos(sky.delta) * cos(h)));
}

export type Moon = {
  /** 0 is new, a quarter of the way is the first quarter, 0.5 is full. */
  part: number;
  /** How much of its face is lit, 0 to 1. */
  lit: number;
};

export function moonOn(at: Date): Moon {
  const [moon, sun] = [moonAt(at), sunAt(at)];
  const away = deg(Math.acos(cos(moon.beta) * cos(moon.lambda - sun.lambda)));
  // The sun is so much farther than the moon that the angle at the moon is what is left of half a turn.
  const phase = 180 - away - 0.1468 * sin(away);
  return { part: turn(moon.lambda - sun.lambda) / 360, lit: (1 + cos(phase)) / 2 };
}

/** How much the moon's own north leans from straight up, as it is seen from a place: in the tropics it lies on its side. */
export function leanOf(at: Date, place: Place): number {
  const moon = moonAt(at);
  const t = (julian(at) - J2000) / CENTURY;
  const [here, north] = [toSky(moon.lambda, moon.beta, t), toSky(moon.lambda, moon.beta + 0.1, t)];
  const axis = deg(Math.atan2((turn(north.alpha - here.alpha + 180) - 180) * cos(here.delta), north.delta - here.delta));
  const h = hourAngle(at, place, moon);
  const vertical = deg(Math.atan2(sin(h), Math.tan(rad(place.latitude)) * cos(moon.delta) - sin(moon.delta) * cos(h)));
  return turn(axis - vertical + 180) - 180;
}

export const moonHeight = (at: Date, place: Place) => altitude(at, place, moonAt(at));

const LOOK_MIN = 10;
type Crossing = { rise: Date | null; set: Date | null };
/** Walks through a day looking for the moment something comes over the horizon, and the moment it goes under. */
function crossings(from: Date, height: (at: Date) => number): Crossing {
  const step = LOOK_MIN * 60_000;
  const looks = Array.from({ length: DAY_MS / step + 1 }, (_, i) => { const at = new Date(from.getTime() + i * step); return { at, up: height(at) }; });
  const between = (up: boolean) => {
    const i = looks.findIndex((look, n) => n > 0 && (up ? looks[n - 1]!.up < 0 && look.up >= 0 : looks[n - 1]!.up >= 0 && look.up < 0));
    if (i < 1) return null;
    const [before, after] = [looks[i - 1]!, looks[i]!];
    return new Date(before.at.getTime() + (step * before.up) / (before.up - after.up));
  };
  return { rise: between(true), set: between(false) };
}

/** Air bends light: the sun is seen a little before it is there. The moon is near enough for its distance to count too. */
const SUN_EDGE = -0.833;
const AIR = 0.5667;
const RADIUS = 0.7275;
export const sunDay = (midnight: Date, place: Place): Crossing => crossings(midnight, (at) => altitude(at, place, sunAt(at)) - SUN_EDGE);
export const moonDay = (midnight: Date, place: Place): Crossing => crossings(midnight, (at) => { const moon = moonAt(at); return altitude(at, place, moon) - (RADIUS * moon.parallax - AIR); });

/** The hour of a night to show it at: when people look up, if the moon is out by then, or the first time it can be seen. */
const FIRST_LOOK = 19;
const NIGHT_HOURS = 11;
const CLEAR = 12;
export function whenSeen(midnight: Date, place: Place): Date {
  const hours = Array.from({ length: NIGHT_HOURS }, (_, i) => new Date(midnight.getTime() + (FIRST_LOOK + i) * HOUR_MS));
  return hours.find((at) => moonHeight(at, place) > CLEAR) ?? hours[0]!;
}

/** What the countryside calls it, and what it is doing. */
export type Season = 'tender' | 'growing' | 'ripe' | 'waning';
const NEAR = 0.085;
export function seasonOf(part: number): Season {
  if (part < NEAR || part > 1 - NEAR) return 'tender';
  if (Math.abs(part - 0.5) < NEAR) return 'ripe';
  return part < 0.5 ? 'growing' : 'waning';
}

export type Shape = PhaseName | 'crescent' | 'almost' | 'less' | 'thin';
const EDGE = 0.018;
/** Its name on a given night: the four that have a date, and what comes between. */
export function shapeOf(part: number): Shape {
  const quarter = Math.round(part * 4);
  if (Math.abs(part * 4 - quarter) < EDGE * 4) return ORDER[quarter % 4]!;
  return (['crescent', 'almost', 'less', 'thin'] as const)[Math.floor(part * 4)]!;
}

/** The hours of one night when the moon gives light to walk by: between the sun going down and coming up again. Null when there are none. */
const DIM = 0.12;
export function moonlit(midnight: Date, place: Place): { from: Date; to: Date } | null {
  const next = new Date(midnight.getTime() + DAY_MS);
  const [dusk, dawn] = [sunDay(midnight, place).set, sunDay(next, place).rise];
  if (!dusk || !dawn || moonOn(dusk).lit < DIM) return null;
  const [today, after] = [moonDay(midnight, place), moonDay(next, place)];
  const tonight = (at: Date | null) => at !== null && at > dusk && at < dawn;
  const from = moonHeight(dusk, place) > 0 ? dusk : [today.rise, after.rise].find(tonight);
  const to = moonHeight(dawn, place) > 0 ? dawn : [today.set, after.set].find(tonight);
  return from && to && from < to ? { from, to } : null;
}

/** The sea follows the moon a day or two behind: it rises and falls most after new and full, and least after the quarters. */
export type Tide = 'large' | 'small' | null;
const BEHIND = 0.045;
const NEARLY = 0.055;
export function tideOn(part: number): Tide {
  const from = (moment: number) => Math.abs((((part - moment - BEHIND) % 1) + 1.5) % 1 - 0.5);
  if (Math.min(from(0), from(0.5)) < NEARLY) return 'large';
  return Math.min(from(0.25), from(0.75)) < NEARLY ? 'small' : null;
}
