import { plain } from '../guides/listen';
import { hourIn, soonIn } from './read';
import { DIGITS, findWords, firstOf, words } from './text';

/**
 * "Voy para Estelí, llego a las 6, avísale a mi gente" (docs/NEAR.md), "ya llegué", "¿ya llegó mi hija?" and "diles que estoy
 * bien". It only reads; near/service.ts does it. It has to be surely about this: "voy para el mercado" alone is somebody talking.
 */
export type Trip = { place?: string; /** "18:00", on their clock. */ hour?: string; /** They did not say whether of the morning or of the evening: it is the next one. */ next?: true; /** Or in how many minutes. */ minutes?: number };
export type JourneyOrder =
  | ({ how: 'start' } & Trip)
  | { how: 'arrived' } | { how: 'more' } | { how: 'stop' } | { how: 'well' }
  /** They want to know of others, or that others tell them. */
  | { how: 'whose' } | { how: 'follow' };

const MOVING = ['voy saliendo para', 'voy saliendo a', 'voy saliendo hacia', 'voy de camino a', 'voy de camino para', 'voy en camino a', 'voy en camino para', 'me voy para', 'me voy a', 'voy para', 'voy hacia', 'voy a', 'vamos para', 'salgo para', 'salgo hacia', 'salgo a', 'viajo para', 'viajo a', 'ya sali para', 'on my way to', 'i am going to', 'going to'];
/** "Voy a comprar" is no place. Verbs end like this. Matches "comprar", "salir"; rejects "casa". Tester: https://regex101.com/?regex=%5Ba-z%5D%7B2%7D%28%3F%3Aar%7Cer%7Cir%29%24 */
const VERB = /[a-z]{2}(?:ar|er|ir|arle|erle|irle)$/;
const TELL = ['avisale', 'avisales', 'avisa', 'avisen', 'avisenle', 'avisar', 'avises', 'avisarle', 'avisarles', 'decile', 'deciles', 'dile', 'diles', 'digale', 'tell my', 'let my', 'sepa', 'sepan'];
const ARRIVES = ['llegue', 'llego', 'llegar', 'llegando', 'arrive', 'get there', 'got there'];
/** Where the name of the place ends. */
const STOPS = new Set(['y', 'llego', 'llegare', 'llegando', 'llegar', 'a', 'como', 'tipo', 'en', 'por', 'avisale', 'avisales', 'avisa', 'avisen', 'dile', 'diles', 'decile', 'deciles', 'ahora', 'ahorita', 'hoy', 'manana', 'ya', 'cuando', 'si', 'que', 'para', 'salgo', 'pero', 'desde', 'i', 'and', 'at', 'tell', 'por']);
const PARTS_OF_PLACE = 6;
const PART_OF_DAY = new Set(['manana', 'tarde', 'noche', 'madrugada', 'mediodia', 'medianoche', 'am', 'pm', 'morning', 'evening', 'night']);
const [NOON, HALF_HOUR, HOUR_AND_HALF] = [12, 30, 90];
const ARRIVED = ['ya llegue', 'llegue bien', 'ya estoy en casa', 'ya estoy en la casa', 'ya llegamos', 'ya estoy aca', 'i arrived', 'i got here', 'i am here'];
const MORE = ['voy atrasado', 'voy atrasada', 'voy tarde', 'me falta media hora', 'todavia no llego', 'aun no llego', 'media hora mas', '30 minutos mas', 'treinta minutos mas'];
const OFF = ['ya no voy', 'ya no viajo', 'cancela mi viaje', 'cancela el viaje'];
const WELL = ['estoy bien', 'estamos bien', 'i am ok', 'i am well', 'im ok'];
const THEIRS = ['mi gente', 'mi hija', 'mi hijo', 'mi mama', 'mi papa', 'mi esposo', 'mi esposa', 'mi hermana', 'mi hermano', 'mi abuela', 'mi abuelo', 'mi novio', 'mi novia', 'mis hijos', 'mi familia'];
const THINGS = ['paquete', 'encomienda', 'pedido', 'envio', 'bus', 'dinero', 'remesa'];
const SHORT = 10;

export function journeyIn(text: string, going = false): JourneyOrder | null {
  const raw = words(text);
  const said = raw.map((word) => plain(word));
  const has = (phrases: readonly string[]) => firstOf(said, phrases) !== null;
  if (!said.length || has(THINGS)) return null;
  const short = said.length <= SHORT;
  // "Avísame cuando llegue mi hija": it is the other one who says it.
  if (has(['avisame', 'avisenme', 'me avisas', 'me avises', 'saber si llego', 'saber cuando llegue']) && has(['llegue', 'llego', 'llega', 'llegues']) && (has(THEIRS) || said.at(-1)!.startsWith('llegue'))) return { how: 'follow' };
  if (has(['ya llego', 'llego bien', 'como va', 'como esta', 'como estan']) && has(THEIRS) && !has(TELL) && short) return { how: 'whose' };
  if (has(TELL) && has(WELL)) return { how: 'well' };
  // "Voy a llegar tarde al trabajo, avísale a mi jefe" is a message to write.
  if (has(['llegar tarde', 'llego tarde', 'llegare tarde'])) return null;
  if (short && has(ARRIVED) && !said.includes('cuando')) return { how: 'arrived' };
  if (going && short && has(OFF)) return { how: 'stop' };
  if (going && short && has(MORE)) return { how: 'more' };

  const move = firstOf(said, MOVING);
  const place = move ? placeAfter(raw, said, move.end) : '';
  const time = timeIn(text);
  const asks = has(TELL) && has(ARRIVES);
  // "Voy a Estelí y llego a las 6": with the hour of arriving nobody says it for another reason.
  if (!asks && !(place && time && has(ARRIVES))) return null;
  return { how: 'start', ...(place ? { place } : {}), ...time };
}

function placeAfter(raw: readonly string[], said: readonly string[], from: number): string {
  if (VERB.test(said[from] ?? '')) return '';
  let end = from;
  while (end < said.length && end - from < PARTS_OF_PLACE && !STOPS.has(said[end]!) && !DIGITS.test(said[end]!)) end += 1;
  return raw.slice(from, end).join(' ');
}
/** "A las 6", "en 2 horas", "en media hora". An hour without morning or evening is the next one (near/hour.ts). */
export function timeIn(text: string): Pick<Trip, 'hour' | 'next' | 'minutes'> | null {
  const said = words(text).map((word) => plain(word));
  const half = findWords(said, 'hora y media') >= 0 ? HOUR_AND_HALF : findWords(said, 'en media hora') >= 0 ? HALF_HOUR : 0;
  const minutes = half || soonIn(text);
  if (minutes) return { minutes };
  const hour = hourIn(text);
  if (!hour) return null;
  const known = said.some((word) => PART_OF_DAY.has(word)) || /* 13:00 and later say it by themselves. */ said.some((word) => Number(word.split(':')[0]) > NOON);
  return known ? { hour } : { hour, next: true };
}
/** What they answer to "¿a dónde vas?": "a Estelí", "para la casa de mi mamá". */
export function placeSaid(text: string): string {
  const raw = words(text);
  const said = raw.map((word) => plain(word));
  const move = firstOf(said, MOVING);
  const from = move ? move.end : ['a', 'para', 'hacia', 'to'].includes(said[0] ?? '') ? 1 : 0;
  return placeAfter(raw, said, from) || (findWords(said, 'no se') >= 0 ? '' : raw.slice(from, from + PARTS_OF_PLACE).join(' '));
}
