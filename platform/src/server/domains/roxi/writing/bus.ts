import { plain } from '../guides/listen';
import { firstOf, words } from './text';

/**
 * "¿Qué bus me lleva de la UCA al Huembes?", "¿qué ruta va al Mayoreo?", "¿por dónde pasa la 110?" (docs/BUS.md). Only what was asked is
 * read here; which places and which routes there are is known by who answers (reply-bus.ts).
 */
export type BusSaid = { how: 'trip'; from?: string; to?: string; /** From the telephone's own place, which she does not know. */ here?: true } | { how: 'passes'; at: string } | { how: 'route'; route: string; hours?: true };

const BUSES = ['bus', 'buses', 'ruta', 'rutas', 'camioneta', 'transporte publico'];
const GOING = ['me lleva', 'me llevan', 'me deja', 'me dejan', 'nos lleva', 'va a', 'va al', 'va para', 'va hacia', 'van a', 'van al', 'van para', 'voy a', 'voy al', 'voy para', 'llega a', 'llega al', 'llegan a', 'llego a', 'llego al', 'llegar a', 'llegar al', 'agarro', 'agarrar', 'agarra', 'tomo', 'tomar', 'cojo', 'sirve para', 'sirve', 'para ir', 'puedo ir', 'pasa por', 'pasan por', 'do i take', 'should i take', 'goes to', 'go to', 'gets to', 'get to', 'takes me', 'to get'];
const ASKS = ['que', 'cual', 'cuales', 'como', 'donde', 'which', 'what', 'how', 'where', 'necesito', 'quiero', 'busco', 'hay', 'existe', 'is there', 'dime', 'decime', 'dame'];
const HOURS = ['a que hora', 'hasta que hora', 'desde que hora', 'horario', 'horarios', 'hora pasa', 'ultimo', 'ultima', 'primer', 'primero', 'what time', 'hours', 'last bus', 'first bus', 'schedule'];
const ROADS = ['por donde', 'recorrido', 'paradas', 'donde pasa', 'donde para', 'which stops', 'where does'];
/** Not a question about how to get somewhere: a bus that is sold, a job, something that was lost on one. */
const OTHER = ['vendo', 'vende', 'venta', 'compro', 'comprar', 'alquilo', 'alquiler', 'chofer', 'conductor', 'cobrador', 'trabajo de', 'empleo', 'perdi', 'perdio', 'robaron', 'asaltaron', 'deje olvidado', 'olvide', 'accidente', 'excursion', 'viaje de', 'driver job', 'for sale', 'i lost', 'recuerdame', 'recordame', 'avisame', 'remind'];

/** The number or the letters of a route. Matches "la 110", "ruta 6", "la ruta MR4" and "bus 125cs"; rejects "a las 6". Tester: https://regex101.com/?flavor=javascript&regex=%5Cb%28%3F%3Aruta%7Croute%7Cbus%7Cla%7Cthe%29%5Cs%2B%28%3F%3Aruta%5Cs%2B%7Croute%5Cs%2B%7Cbus%5Cs%2B%7Cde%5Cs%2Bla%5Cs%2B%7Cla%5Cs%2B%29%3F%28%5Cd%7B3%7D%28%3F%3A%5Cs%3Fcs%29%3F%7C6%7Cmr%5Cs%3F4%7Cesq%7Csis%7Cvan%29%5Cb */
const ROUTE = /\b(?:ruta|route|bus|la|the)\s+(?:ruta\s+|route\s+|bus\s+|de\s+la\s+|la\s+)?(\d{3}(?:\s?cs)?|6|mr\s?4|esq|sis|van)\b/;
/** Where one place ends and the other begins. Matches "de la uca al huembes", "desde la uca hasta el mayoreo" and "from uca to huembes". Tester: https://regex101.com/?flavor=javascript&regex=%5Cb%28%3F%3Adesde%7Cde%7Cdel%7Cfrom%29%5Cs%2B%28.%2B%3F%29%5Cs%2B%28%3F%3Aa%7Cal%7Chasta%7Chacia%7Cpara%7Cto%29%5Cs%2B%28.%2B%29%24 */
const BOTH = /\b(?:desde|de|del|from)\s+(.+?)\s+(?:a|al|hasta|hacia|para|to)\s+(.+)$/;
/** The other way round. Matches "al huembes desde la uca" and "to huembes from uca". Tester: https://regex101.com/?flavor=javascript&regex=%5Cb%28%3F%3Aa%7Cal%7Chasta%7Chacia%7Cpara%7Cto%29%5Cs%2B%28.%2B%3F%29%5Cs%2B%28%3F%3Adesde%7Cfrom%7Csaliendo%5Cs%2Bde%7Csi%5Cs%2B%28%3F%3Aestoy%7Csalgo%29%5Cs%2B%28%3F%3Aen%7Cde%29%29%5Cs%2B%28.%2B%29%24 */
const TURNED = /\b(?:a|al|hasta|hacia|para|to)\s+(.+?)\s+(?:desde|from|saliendo\s+de|si\s+(?:estoy|salgo)\s+(?:en|de))\s+(.+)$/;
/** Only where to. The last one counts: "qué bus tomo para ir al mayoreo". Tester: https://regex101.com/?flavor=javascript&regex=.*%5Cb%28%3F%3Aa%7Cal%7Chasta%7Chacia%7Cpara%7Cto%29%5Cs%2B%28%3F%21ir%5Cb%7Cllegar%5Cb%7Cget%5Cb%7Cgo%5Cb%29%28.%2B%29%24 */
const WHERE = /.*?\b(?:a|al|hasta|hacia|para|to)\s+(?!ir\b|llegar\b|get\b|go\b|que\b|las?\s+\d)(.+)$/;
/** Matches "pasa por la uca". Tester: https://regex101.com/?flavor=javascript&regex=%5Cb%28%3F%3Apasan%3F%7Cpasses%7Cpass%7Cstops%3F%29%5Cs%2B%28%3F%3Apor%7Cby%7Cat%7Cen%29%5Cs%2B%28.%2B%29%24 */
const PASSES = /\b(?:pasan?|passes|pass|stops?)\s+(?:por|by|at|en)\s+(.+)$/;
/** What is said after the place and is not of it. Tester: https://regex101.com/?flavor=javascript&regex=%5Cs%2B%28%3F%3Aen%5Cs%2B%28%3F%3Abus%7Cruta%7Cmanagua%29%7Cpor%5Cs%2Bfavor%7Cby%5Cs%2Bbus%7Cplease%7Cporfa%7Choy%7Cahorita%7Cahora%7Cmanana%29%5Cb.*%24 */
const TAIL = /\s+(?:en\s+(?:bus|ruta|managua)|por\s+favor|by\s+bus|please|porfa|hoy|ahorita|ahora|manana)\b.*$/;
const HERE = ['aqui', 'aca', 'donde estoy', 'mi ubicacion', 'here', 'where i am', 'my location'];
/** Signs around a name. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5E%5B%5Cs%C2%BF%C2%A1%22%27%C2%AB%C2%BB.%2C%3B%3A%5D%2B%7C%5B%5Cs%3F%21%22%27%C2%AB%C2%BB.%2C%3B%3A%5D%2B%24 */
const SIGNS = /^[\s¿¡"'«».,;:]+|[\s?!"'«».,;:]+$/g;
const LONGEST = 90;
const clean = (text: string | undefined): string | undefined => { const said = text?.replace(TAIL, '').replace(SIGNS, '').slice(0, LONGEST).trim(); return said ? said : undefined; };

/** `waits`: she had just asked for the place that is missing. */
export function busIn(text: string, waits?: { from?: string; to?: string } | null): BusSaid | null {
  const said = plain(text).replace(SIGNS, '');
  const list = words(text).map((word) => plain(word));
  const has = (phrases: readonly string[]) => firstOf(list, phrases) !== null;
  if (has(OTHER)) return null;
  const about = ROUTE.exec(said);
  if (about && (has(HOURS) || has(ROADS)) ) return { how: 'route', route: about[1]!.replace(' ', '').toUpperCase(), ...(has(HOURS) ? { hours: true as const } : {}) };
  if (has(BUSES) && (has(GOING) || (has(ASKS) && (BOTH.test(said) || WHERE.test(said))))) {
    const passes = PASSES.exec(said);
    if (passes && !BOTH.test(said)) { const at = clean(passes[1]); if (at) return { how: 'passes', at }; }
    // What comes before the question is not a place: "de qué bus me lleva".
    const rest = said.slice(Math.max(0, ...GOING.map((phrase) => said.indexOf(phrase))));
    const [turned, both] = [TURNED.exec(rest), BOTH.exec(rest) ?? BOTH.exec(said)];
    const [from, to] = turned ? [clean(turned[2]), clean(turned[1])] : both ? [clean(both[1]), clean(both[2])] : [undefined, clean(WHERE.exec(rest)?.[1] ?? WHERE.exec(said)?.[1])];
    const here = from !== undefined && firstOf(from.split(' '), HERE) !== null;
    return { how: 'trip', ...(from && !here ? { from } : {}), ...(to ? { to } : {}), ...(here ? { here: true as const } : {}) };
  }
  if (about && list.length <= 4 && /\b(?:ruta|route)\b/.test(said)) return { how: 'route', route: about[1]!.replace(' ', '').toUpperCase() };
  if (waits && list.length && list.length <= 16) {
    const told = clean(said.replace(/^(?:desde|de|del|a|al|en|estoy en|salgo de|voy a|voy al|from|to)\s+/, ''));
    if (told) return waits.to ? { how: 'trip', to: waits.to, ...(firstOf(told.split(' '), HERE) ? { here: true as const } : { from: told }) } : { how: 'trip', ...(waits.from ? { from: waits.from } : {}), to: told };
  }
  return null;
}
