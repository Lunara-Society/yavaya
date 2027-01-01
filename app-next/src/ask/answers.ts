import { isHere } from '../hub/medical.ts';
import type { Screen } from '../roxi/driver.ts';
import { dayWords, hourWords } from '../salud/companyFacts.ts';
import { topicOf } from '../salud/aidFacts.ts';
import { countryOf, type Line } from '../salud/emergencyNumbers.ts';
import { ASK, CLOCKS, DANGERS, FEASTS, MONTHS, NUMBERS, SAID, UNITS, type UnitName } from '../words/ask.ts';
import { MOON } from '../words/districts.ts';
import { ACRE, ARROBA, figure, HECTARE, MANZANA, POUND, QUINTAL, TON, VARA } from '../work/measuresFacts.ts';
import { clockAt, midnightAt, moonOn, phasesAfter, shapeOf, sunDay, whenSeen, type Place } from '../work/moonFacts.ts';
import { START, shopping, wallOf } from '../work/worksFacts.ts';
import { isNumber, isSaid, listen, pieces, readCues, says, scoreOf, sound, type Piece } from './listen.ts';

/**
 * Questions that have an answer: how many pounds, how many blocks, when the moon is full, what time it is in Madrid,
 * who to call. Worked out on the phone with the same rules as the tools, so both always say the same.
 */
export type Here = { now: Date; place: Place; town: string; /** The town's code, for its country's numbers. */ code?: string };
export type Answer = { title: string; line: string; detail?: string; /** Where to see more, and what the button says. */ more?: { label: string; screen: Screen }; /** A number to call now. */ call?: string };

const upper = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
const read = (text: string) => pieces(text, NUMBERS);
const has = (all: readonly Piece[], words: readonly string[]) => all.some((piece) => isSaid(piece, ...words));
const tool = (district: string, name: string, start?: string): Screen => ({ kind: 'tool', district, tool: name, ...(start ? { with: start } : {}) });

/** ---- Danger comes first ---- */
type Danger = keyof typeof DANGERS;
const DANGER_CUES = (Object.keys(DANGERS) as Danger[]).map((kind) => ({ kind, cues: readCues(DANGERS[kind]) }));
/** What each needs on the other end, as emergencyNumbers.ts names it. */
const ANSWERS_AS: Record<Danger, readonly string[]> = { ambulance: ['ambulancia'], police: ['policia'], fire: ['bomberos'], hurt: ['violencia', 'policia'], alone: ['escuche', 'ambulancia'] };

export function dangerIn(text: string): Danger | null {
  const said = listen(text);
  const worst = DANGER_CUES.map(({ kind, cues }) => ({ kind, score: scoreOf(cues, said) })).sort((a, b) => b.score - a.score)[0]!;
  return worst.score > 0 ? worst.kind : null;
}

function danger(text: string, { code }: Here): Answer | null {
  const kind = dangerIn(text);
  if (!kind) return null;
  const { urgent, support } = countryOf(code);
  const lines: readonly Line[] = [...support, ...urgent];
  const line = ANSWERS_AS[kind].map((word) => lines.find(({ who, hint }) => says(listen(`${who} ${hint ?? ''}`), [word]))).find(Boolean) ?? urgent[0]!;
  // While the ambulance comes there is something to do, and the first minutes are theirs.
  const more = kind === 'ambulance' && isHere('aid') ? { label: ASK.meanwhile, screen: tool('salud', 'aid', topicOf(text) ?? undefined) } : undefined;
  return { title: line.number, line: line.who, detail: ASK.danger[kind], call: line.number, more };
}

/** ---- Sums ---- */
function percent(text: string): Answer | null {
  const all = read(text);
  const at = all.findIndex((piece, i) => isNumber(piece) && (isSaid(all[i + 1], '%') || (isSaid(all[i + 1], 'por') && isSaid(all[i + 2], 'ciento'))));
  const part = all[at];
  const whole = all.filter((piece, i) => i !== at && isNumber(piece)).at(-1);
  if (!isNumber(part) || !isNumber(whole)) return null;
  const share = (whole.number * part.number) / 100;
  const names = [figure(part.number), figure(whole.number)] as const;
  if (has(all, SAID.less)) return { title: figure(whole.number - share), line: ASK.less(...names) };
  if (has(all, SAID.more)) return { title: figure(whole.number + share), line: ASK.more(...names) };
  return { title: figure(share), line: ASK.percent(...names) };
}

type Step = { sign: string; number: number };
/** "45 por 12 más 8": only numbers and signs, or it is not a sum but a sentence. */
function sum(text: string): Answer | null {
  const all = read(text).filter((piece) => !isSaid(piece, ...SAID.asking));
  const signs: Array<string | null> = all.map((piece) => ('word' in piece ? (SAID.signs[piece.word] ?? null) : ''));
  if (signs.includes(null) || !isNumber(all[0]) || !isNumber(all.at(-1))) return null;
  const steps = all.flatMap((piece, i): Step[] => (isNumber(piece) ? [{ sign: i === 0 ? '+' : (signs[i - 1] ?? ''), number: piece.number }] : []));
  if (steps.length < 2 || steps.some(({ sign }) => sign === '')) return null;
  // Times and divided go before plus and minus: each joins the number on its left.
  const terms = steps.reduce<number[]>((list, { sign, number }) => {
    if (sign === '×' || sign === '÷') return [...list.slice(0, -1), sign === '×' ? list.at(-1)! * number : list.at(-1)! / number];
    return [...list, sign === '-' ? -number : number];
  }, []);
  const total = terms.reduce((a, b) => a + b, 0);
  return Number.isFinite(total) ? { title: figure(total), line: steps.map(({ sign, number }, i) => (i === 0 ? figure(number) : `${sign} ${figure(number)}`)).join(' ') } : null;
}

/** ---- Measures ---- */
/** Kilos, square metres, metres and litres in one of each. */
const SIZES: Record<UnitName, { kind: 'weight' | 'land' | 'length' | 'volume'; size: number }> = {
  pound: { kind: 'weight', size: POUND }, kilo: { kind: 'weight', size: 1 }, quintal: { kind: 'weight', size: QUINTAL }, arroba: { kind: 'weight', size: ARROBA }, ounce: { kind: 'weight', size: POUND / 16 }, gram: { kind: 'weight', size: 0.001 }, ton: { kind: 'weight', size: TON },
  manzana: { kind: 'land', size: MANZANA }, hectare: { kind: 'land', size: HECTARE }, metre2: { kind: 'land', size: 1 }, vara2: { kind: 'land', size: VARA * VARA }, acre: { kind: 'land', size: ACRE },
  vara: { kind: 'length', size: VARA }, metre: { kind: 'length', size: 1 }, foot: { kind: 'length', size: 0.3048 }, inch: { kind: 'length', size: 0.0254 }, yard: { kind: 'length', size: 0.9144 }, mile: { kind: 'length', size: 1609.344 }, km: { kind: 'length', size: 1000 }, cm: { kind: 'length', size: 0.01 },
  gallon: { kind: 'volume', size: 3.785411784 }, litre: { kind: 'volume', size: 1 },
};
/** What each kind is said in when nobody asked for one in particular. */
const USUAL: Record<'weight' | 'land' | 'length' | 'volume', readonly UnitName[]> = { weight: ['pound', 'kilo', 'arroba'], land: ['hectare', 'metre2', 'manzana'], length: ['metre', 'vara', 'foot'], volume: ['litre', 'gallon'] };
const NAMES = new Map((Object.keys(UNITS) as UnitName[]).flatMap((name) => UNITS[name].said.map((word) => [sound(word), name] as const)));
const SQUARED: Partial<Record<UnitName, UnitName>> = { metre: 'metre2', vara: 'vara2' };
const amount = (value: number, unit: UnitName) => `${figure(value)} ${value === 1 ? UNITS[unit].one : UNITS[unit].many}`;

/** How many, said just before a unit: "3", "1 1/2", "media"; and "y media" after it. */
function countAt(all: readonly Piece[], i: number): number | null {
  const last = all[i - 1];
  if (!isNumber(last)) return null;
  const half = isSaid(all[i + 1], 'y') && isNumber(all[i + 2]) ? (all[i + 2] as { number: number }).number : 0;
  const over = isSaid(all[i - 2], '/') ? all[i - 3] : undefined;
  if (!isNumber(over)) return last.number + half;
  const whole = all[i - 4];
  return (isNumber(whole) ? whole.number : 0) + over.number / last.number;
}

function convert(text: string): Answer | null {
  const all = read(text);
  const units = all.flatMap((piece, i) => {
    const name = 'word' in piece ? NAMES.get(sound(piece.word)) : undefined;
    return name ? [{ name: isSaid(all[i + 1], ...SAID.squared) ? (SQUARED[name] ?? name) : name, count: countAt(all, i) }] : [];
  });
  const from = units.find(({ count }) => count !== null) ?? (units.length > 1 ? { ...units.at(-1)!, count: 1 } : undefined);
  if (!from?.count) return null;
  const { kind, size } = SIZES[from.name];
  const asked = units.find(({ name }) => name !== from.name && SIZES[name].kind === kind)?.name;
  // Without another measure to go to, it is a question only when nothing else was said: "vendo 3 quintales" is not one.
  const loose = all.some((piece) => 'word' in piece && !NAMES.has(sound(piece.word)) && !isSaid(piece, 'y', '/', ...SAID.squared, ...SAID.asking));
  if (!asked && loose) return null;
  const base = from.count * size;
  const [to, ...others] = [...(asked ? [asked] : []), ...USUAL[kind].filter((name) => name !== asked && name !== from.name)];
  const worth = (name: UnitName) => amount(base / SIZES[name].size, name);
  return { title: worth(to!), line: amount(from.count, from.name), detail: others.length > 0 ? ASK.also(others.map(worth)) : undefined, ...(kind === 'land' || kind === 'weight' ? { more: { label: ASK.seeMeasures, screen: tool('campo', 'measures') } } : {}) };
}

/** A thermometer in the other degrees: many here are in Fahrenheit. */
function degrees(text: string): Answer | null {
  // Tokenization would strip the dollar sign, turning C$ into Celsius.
  if (/\$/.test(text)) return null;
  const all = read(text);
  const [hot, cold] = [has(all, SAID.fahrenheit), has(all, SAID.celsius)];
  const at = all.findIndex(isNumber);
  const value = all[at];
  if (!isNumber(value) || !(hot || cold)) return null;
  const named = isSaid(all[at + 1], 'grados') ? all[at + 2] : all[at + 1];
  const isHot = isSaid(named, ...SAID.fahrenheit);
  const show = (number: number, sign: string) => `${number.toLocaleString('es-NI', { maximumFractionDigits: 1 })} °${sign}`;
  return isHot ? { title: show(((value.number - 32) * 5) / 9, 'C'), line: show(value.number, 'F') } : { title: show((value.number * 9) / 5 + 32, 'F'), line: show(value.number, 'C') };
}

/** ---- Building ---- */
/** "3 por 4" or "4 por 5 por 2.6"; null when no size was said. */
function sizeIn(all: readonly Piece[]): number[] | null {
  const at = all.findIndex((piece, i) => isNumber(piece) && isSaid(all[i + 1], 'por') && isNumber(all[i + 2]));
  if (at < 0) return null;
  const third = isSaid(all[at + 3], 'por') ? all[at + 4] : undefined;
  return [all[at], all[at + 2], third].filter(isNumber).map(({ number }) => number);
}
/** The size of a room somebody wants to build; null when it is a wall, or no size was said. */
export function roomIn(text: string): number[] | null {
  const all = read(text);
  return has(all, SAID.wall) ? null : sizeIn(all);
}

const MOST_METRES = 30;
function building(text: string): Answer | null {
  const all = read(text);
  const size = sizeIn(all);
  if (!size || size.some((side) => side <= 0 || side > MOST_METRES)) return null;
  const [wide, long, high = START.high] = size as [number, number, number?];
  const names = [figure(wide), figure(long)] as const;
  if (has(all, SAID.wall)) {
    const { blocks, bags } = wallOf(wide * long);
    return { title: ASK.blocks(figure(blocks)), line: ASK.wall(...names), detail: ASK.bags(bags) };
  }
  if (!has(all, SAID.room)) return null;
  const { blocks, bags } = shopping({ ...START, wide, long, high });
  return { title: ASK.blocks(figure(blocks)), line: ASK.room(...names), detail: ASK.bags(bags), more: { label: ASK.seeWorks, screen: tool('hogar', 'works', size.join('x')) } };
}

/** ---- The sky ---- */
function sky(text: string, { now, place, town }: Here): Answer | null {
  const all = read(text);
  const today = midnightAt(now, place);
  if (has(all, ['luna'])) {
    const more = { label: ASK.seeMoon, screen: tool('campo', 'moon') };
    const asked = Object.keys(SAID.moon).find((word) => has(all, [word]));
    const phase = asked && phasesAfter(now, 5).find(({ name }) => name === SAID.moon[asked]);
    if (phase) {
      const at = clockAt(phase.at, place);
      return { title: upper(dayWords(at, clockAt(now, place))), line: `${MOON.shape[phase.name]}, ${hourWords(at)}`, detail: ASK.seenFrom(town), more };
    }
    const { part, lit } = moonOn(whenSeen(today, place));
    return { title: MOON.shape[shapeOf(part)]!, line: ASK.tonight(Math.round(lit * 100)), detail: ASK.seenFrom(town), more };
  }
  const [dawn, dusk] = [has(all, SAID.dawn), has(all, SAID.dusk)];
  // "Sale" and "pone" are said of many things: of the sun, only when it is named.
  if (!(dawn || dusk) || (has(all, ['sale', 'pone']) && !has(all, ['sol']))) return null;
  const { rise, set } = sunDay(today, place);
  const at = dawn ? rise : set;
  return at ? { title: hourWords(clockAt(at, place)), line: dawn ? ASK.sunrise : ASK.sunset, detail: ASK.seenFrom(town) } : null;
}

/** ---- Clocks and dates ---- */
/** A moment as a far clock shows it; null on a phone that does not know that city's time. */
function wallIn(zone: string, now: Date): Date | null {
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(now).map(({ type, value }) => [type, Number(value)]));
    return new Date(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!);
  } catch {
    return null;
  }
}
const HOUR_MS = 3_600_000;
function clock(text: string, { now }: Here): Answer | null {
  const all = read(text);
  const city = CLOCKS.find(({ said }) => has(all, said));
  if (!city || !has(all, ['hora', 'horas'])) return null;
  const there = wallIn(city.zone, now);
  if (!there) return null;
  const here = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
  return { title: hourWords(there), line: ASK.hourIn(city.name), detail: ASK.ahead((there.getTime() - here.getTime()) / HOUR_MS), more: { label: ASK.seeBridge, screen: tool('diaspora', 'bridge') } };
}

const DAY_MS = 86_400_000;
function days(text: string, { now }: Here): Answer | null {
  const all = read(text);
  if (!has(all, SAID.until)) return null;
  const at = all.findIndex((piece, i) => isNumber(piece) && isSaid(all[i + 1], 'de') && isSaid(all[i + 2], ...MONTHS));
  const said = all[at];
  const feast = FEASTS.find((item) => has(all, [item.said]));
  const on = isNumber(said) ? ([MONTHS.findIndex((month) => isSaid(all[at + 2], month)) + 1, said.number] as const) : feast?.on;
  if (!on) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const next = [0, 1].map((ahead) => new Date(now.getFullYear() + ahead, on[0] - 1, on[1])).find((date) => date >= today)!;
  // Rounded, because two days a year are not 24 hours long in some countries.
  const count = Math.round((next.getTime() - today.getTime()) / DAY_MS);
  const date = next.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  return { title: ASK.days(count), line: feast && !isNumber(said) ? `${feast.name}, ${date}` : upper(date) };
}

const WAYS = [danger, percent, building, sum, degrees, convert, sky, clock, days];
/** The answer, when there is one: the first that knows. */
export const answer = (text: string, here: Here): Answer | null => WAYS.reduce<Answer | null>((found, way) => found ?? way(text, here), null);
