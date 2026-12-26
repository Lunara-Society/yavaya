import { BUS_RULES as R } from '@/config/business-rules';
import { meters, toPoint, type Network, type Point } from './network';
import type { Way } from './say';

/**
 * Finding what people name (docs/BUS.md): "huembes", "rotonda bello horizonte", "de la rotonda el güegüense 2 cuadras al lago y 1 arriba".
 * There are few street names in Managua, and nobody uses them: a place is another place, and so many cuadras.
 */
export type RawPlaces = { rows: Array<[name: string, kind: string, lat: number, lon: number, barrio: number]> };
export type Place = { name: string; /** 's' is a stop. */ kind: string; at: Point; /** The barrio that is nearest, to tell two with the same name apart. */ near: string };
type Entry = Place & { keys: Array<Array<readonly [word: string, sound: string]>>; plain: string[] };
export type Finder = readonly Entry[];

/** The marks over the letters, once taken apart. Matches the accent of "é"; rejects "e". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5Cp%7BM%7D */
const MARKS = /\p{M}/gu;
/** Matches "bello" and "110"; stops at spaces and at signs. Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5B%5Cp%7BL%7D%5Cp%7BN%7D%5D%2B */
const WORD = /[\p{L}\p{N}]+/gu;
export const flat = (text: string): string => text.normalize('NFD').replace(MARKS, '').toLowerCase();
/**
 * As it sounds, and not as it is written: "belo horisonte" is "Bello Horizonte". Each one matches a letter that sounds like another.
 * Tester of the last: https://regex101.com/?flavor=javascript&flags=g&regex=%28.%29%5C1%2B matches the "ll" of "bello"; rejects "belo".
 */
const SOUNDS: ReadonlyArray<readonly [RegExp, string]> = [[/ph/g, 'f'], [/qu(?=[ei])/g, 'k'], [/c(?=[ei])|z/g, 's'], [/c/g, 'k'], [/v/g, 'b'], [/h/g, ''], [/gu(?=[ei])|w/g, 'g'], [/y/g, 'i'], [/(.)\1+/g, '$1']];
const sound = (word: string): string => SOUNDS.reduce((said, [from, to]) => said.replace(from, to), word);
/** What kind of place it is: said by some and written by others. Without it the place is still the same. */
const KINDS = new Set(['barrio', 'reparto', 'colonia', 'residencial', 'urbanizacion', 'sector', 'anexo', 'parada', 'terminal', 'edificio', 'plaza', 'centro', 'comercial', 'supermercado', 'super', 'semaforos', 'semaforo', 'rotonda']);
const EMPTY = new Set(['el', 'la', 'los', 'las', 'de', 'del', 'en', 'a', 'al', 'por', 'y', 'the', 'of', 'to', 'at', 'cerca', 'frente', 'esquina']);
/** "Siete Sur" is written "7 Sur". A map and not an object: a shop called "Constructor" is a word too, and an object has one of its own. */
const DIGITS: ReadonlyMap<string, string> = new Map(Object.entries({ uno: '1', dos: '2', tres: '3', cuatro: '4', cinco: '5', seis: '6', siete: '7', ocho: '8', nueve: '9', diez: '10' }));
const wordsOf = (text: string): string[] => { const all = (flat(text).match(WORD) ?? []).map((word) => DIGITS.get(word) ?? word); const said = all.filter((word) => !EMPTY.has(word)); return said.length ? said : all; };

const TOGETHER = 450;
/** A barrio is drawn in several pieces with one name. */
const SAME = 2_000;
/** The stops with the same name are one place, where they are close to each other. */
function stopsOf(network: Network): Place[] {
  const found: Place[] = [];
  const byName = new Map<string, Place[]>();
  for (const { name, at } of network.stops) {
    if (!name) continue;
    const key = flat(name); const same = byName.get(key) ?? [];
    if (same.some((one) => meters(one.at, at) < TOGETHER)) continue;
    const place = { name, kind: 's', at, near: '' }; same.push(place); byName.set(key, same); found.push(place);
  }
  return found;
}
export function openPlaces(raw: RawPlaces, network: Network | null, barrios: RawPlaces = raw): Finder {
  const places = raw.rows.map(([names, kind, lat, lon, barrio]): Place & { names: string[] } => { const all = names.split('|'); return { name: all[0]!, names: all, kind, at: toPoint(lat / 1e4, lon / 1e4), near: barrio >= 0 ? barrios.rows[barrio]![0].split('|')[0]! : '' }; });
  const stops = network ? stopsOf(network).map((place) => ({ ...place, names: [place.name] })) : [];
  return [...places, ...stops].map(({ names, ...place }) => ({ ...place, plain: names.map(flat), keys: names.map((name) => wordsOf(name).map((word) => [word, sound(word)] as const)) }));
}

/** One letter that is missing, that is too many, or that is another one. */
function almost(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let [i, j, wrong] = [0, 0, 0];
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i += 1; j += 1; continue; }
    wrong += 1;
    if (wrong > 1) return false;
    if (a.length > b.length) i += 1; else if (a.length < b.length) j += 1; else { i += 1; j += 1; }
  }
  return wrong + (a.length - i) + (b.length - j) <= 1;
}
const LONG_ENOUGH = 5;
/** The mappers call "Sector X" what is around X. Nobody says it. */
const AROUND = 0.7;
/** What a word of theirs is worth against a word of the name. */
const match = (said: string, spoken: string, [key, heard]: readonly [string, string]): number => {
  if (key === said) return 1;
  if (heard === spoken) return 0.92;
  if (said.length > 1 && key.startsWith(said)) return 0.8;
  if (spoken.length > 2 && heard.startsWith(spoken)) return 0.72;
  return said.length >= LONG_ENOUGH && (almost(spoken, heard) || almost(spoken, heard.slice(0, spoken.length))) ? 0.6 : 0;
};
/** The word that fewest places have, of those that some place has: the one that says where. */
function rare(finder: Finder, said: ReadonlyArray<readonly [string, string]>): string | null {
  let [word, fewest] = [null as string | null, Infinity];
  for (const [one, spoken] of said) {
    if (one.length < 3 || KINDS.has(one)) continue;
    const many = finder.reduce((sum, { keys }) => sum + (keys.some((names) => names.some((key) => match(one, spoken, key) > 0.7)) ? 1 : 0), 0);
    if (many && many < fewest) [word, fewest] = [one, many];
  }
  return word;
}
const WEIGHT: Record<string, number> = { b: 0.5, r: 0.55, m: 0.5, h: 0.35, e: 0.3, s: 0.32, g: 0.2, i: 0.1, p: 0.2, o: 0 };

/** `loose`: a word of theirs may be one that the map does not have ("aeropuerto Sandino"), as long as the one that says the most is there. */
export function find(finder: Finder, text: string, most = 6, loose = false): Place[] {
  const said = wordsOf(text).map((word) => [word, sound(word)] as const);
  if (!said.length) return [];
  const whole = flat(text).trim();
  const rarest = loose ? rare(finder, said) : null;
  if (loose && !rarest) return [];
  const scored: Array<{ place: Entry; score: number }> = [];
  for (const place of finder) {
    let best = 0;
    place.keys.forEach((keys, n) => {
      let sum = 0;
      for (const [word, spoken] of said) {
        let top = 0;
        for (const key of keys) top = Math.max(top, match(word, spoken, key));
        if (!top && (rarest ? word === rarest : !(KINDS.has(word) && said.length > 1))) return;
        sum += top;
      }
      if (!sum) return;
      const [mean, covers] = [sum / said.length, said.length / keys.length];
      best = Math.max(best, mean * 2 + Math.min(1, covers) + (place.plain[n] === whole ? 1 : 0) - n * 0.1);
    });
    if (best) scored.push({ place, score: best + (WEIGHT[place.kind] ?? 0) - (place.plain[0]!.startsWith('sector ') ? AROUND : 0) });
  }
  scored.sort((a, b) => b.score - a.score || a.place.name.length - b.place.name.length);
  const found: Place[] = [];
  for (const { place } of scored) {
    // The stop in front of the market is not another place than the market.
    if (found.some((one) => flat(one.name) === flat(place.name) && (meters(one.at, place.at) < TOGETHER || (one.near === place.near && meters(one.at, place.at) < SAME)))) continue;
    found.push({ name: place.name, kind: place.kind, at: place.at, near: place.near });
    if (found.length === most) break;
  }
  return found;
}

// "2 cuadras al lago" ---------------------------------------------------------------
const WAYS: Record<string, Way> = { lago: 'lake', norte: 'lake', north: 'lake', lake: 'lake', sur: 'south', montana: 'south', south: 'south', arriba: 'up', este: 'up', oriente: 'up', east: 'up', up: 'up', abajo: 'down', oeste: 'down', occidente: 'down', west: 'down', down: 'down' };
const COUNTS: Record<string, number> = { media: 0.5, half: 0.5, un: 1, una: 1, one: 1, dos: 2, two: 2, tres: 3, three: 3, cuatro: 4, four: 4, cinco: 5, five: 5, seis: 6, six: 6 };
/**
 * So many, of what, and which way. Matches "2 cuadras al lago", "1c arriba", "2 1/2 c. al sur", "media cuadra abajo", "50 vrs al lago"; rejects "2 de Agosto" and
 * "Km 9 carretera sur". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%5Cd%2B%28%3F%3A%5B.%2C%5D%5Cd%2B%29%3F%28%3F%3A%5Cs%2B1%5C%2F2%29%3F%7C1%5C%2F2%7Cmedia%7Cuna%3F%7Cdos%7Ctres%7Ccuatro%7Ccinco%7Cseis%29%5Cs%2A%28cuadras%3F%7Ccdas%3F%5C.%3F%7Cc%5C.%3F%7Cvaras%3F%7Cvrs%3F%5C.%3F%7Cblocks%3F%29%28%3F%3A%5Cs%2By%5Cs%2Bmedia%29%3F%5Cs%2B%28%3F%3Aal%3F%5Cs%2B%7Chacia%5Cs%2B%28%3F%3Ael%5Cs%2B%7Cla%5Cs%2B%29%3F%29%3F%28%3F%3Ala%5Cs%2B%29%3F%28lago%7Cnorte%7Csur%7Cmontana%7Carriba%7Ceste%7Coriente%7Cabajo%7Coeste%7Coccidente%29
 */
const STEP = /(\d+(?:[.,]\d+)?(?:\s+1\/2)?|1\/2|media|half|una?|one|dos|two|tres|three|cuatro|four|cinco|five|seis|six)\s*(cuadras?|cdas?\.?|c\.?|varas?|vrs?\.?|blocks?)(\s+y\s+media)?\s+(?:al?\s+|hacia\s+(?:el\s+|la\s+)?)?(?:la\s+)?(lago|lake|norte|north|sur|south|montana|arriba|up|este|oriente|east|abajo|down|oeste|occidente|west)\b/g;
/** What is said after the first one leaves out the cuadras: "2 cuadras al lago y 1 arriba". Matches ", 1 arriba"; rejects "arriba". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%2Cy%5D%5Cs%2A%28%5Cd%2B%28%3F%3A%5B.%2C%5D%5Cd%2B%29%3F%7C1%5C%2F2%7Cmedia%7Cuna%3F%7Cdos%7Ctres%29%5Cs%2B%28%3F%3Aal%3F%5Cs%2B%29%3F%28lago%7Cnorte%7Csur%7Carriba%7Ceste%7Cabajo%7Coeste%29 */
const NEXT = /[,y]\s*(\d+(?:[.,]\d+)?|1\/2|media|una?|dos|tres|cuatro)\s+(?:al?\s+)?(lago|norte|sur|arriba|este|abajo|oeste)\b/g;
/** What opens and closes the name of the place. Matches the "de la " of "de la rotonda" and the ", " of "Metrocentro, ". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%3F%3Adesde%7Cde%7Cdel%29%5Cs%2B */
const OPENS = /^(?:desde|de|del|from)\s+/;
const CLOSES = /[\s,;.:y-]+$/;
const countOf = (text: string): number => { const half = text.includes('1/2') ? 0.5 : 0; const number = Number(text.replace('1/2', '').trim().replace(',', '.')); return COUNTS[text] ?? (Number.isFinite(number) ? number : 0) + half; };

/** The place that they start from, and how far from it; null when there are no cuadras in what they said. */
export function readBlocks(text: string): { base: string; north: number; east: number } | null {
  const said = flat(text);
  const steps: Array<{ at: number; end: number; metres: number; way: Way }> = [];
  for (const found of said.matchAll(STEP)) steps.push({ at: found.index, end: found.index + found[0].length, metres: (countOf(found[1]!) + (found[3] ? 0.5 : 0)) * (found[2]!.startsWith('v') ? R.blockMetres / 100 : R.blockMetres), way: WAYS[found[4]!]! });
  if (!steps.length) return null;
  for (const found of said.matchAll(NEXT)) if (found.index >= steps[0]!.at && !steps.some(({ at, end }) => found.index < end && found.index + found[0].length > at + 1)) steps.push({ at: found.index, end: found.index + found[0].length, metres: countOf(found[1]!) * R.blockMetres, way: WAYS[found[2]!]! });
  const sum = (plus: Way, minus: Way) => steps.reduce((all, { metres, way }) => all + (way === plus ? metres : way === minus ? -metres : 0), 0);
  // Said the other way round too: "2 cuadras al lago de la rotonda".
  const first = said.slice(0, steps[0]!.at); const last = said.slice(Math.max(...steps.map(({ end }) => end)));
  const base = (first.replace(OPENS, '').replace(CLOSES, '') || last.trim().replace(OPENS, '').replace(CLOSES, '')).trim();
  return base ? { base, north: sum('lake', 'south'), east: sum('up', 'down') } : null;
}
export const moved = (at: Point, north: number, east: number): Point => [Math.round(at[0] + (north / 111_320) * 100_000), Math.round(at[1] + (east / (111_320 * Math.cos((at[0] / 100_000) * (Math.PI / 180)))) * 100_000)];

/** What they wrote, as places to choose from. With cuadras, each one is already moved. */
export function lookFor(finder: Finder, text: string, most = 6, loose = false): Place[] {
  const blocks = readBlocks(text);
  if (!blocks) return find(finder, text, most, loose);
  return find(finder, blocks.base, most, loose).map((place) => ({ ...place, at: moved(place.at, blocks.north, blocks.east) }));
}
