import { heard, knowing, listen, readCues, scoreOf, type Cue, type Heard, type Token } from '../guides/listen';
import { cuesOf, GUIDE_IDS } from '../guides/library';
import { A_PERSON, A_THING, FIRST, GAP, HINTS, INTENTS, JOKES, LONG_AGO, type Alarm, type Intent } from './intents';
import learned from './learned.json';
import { table } from './table';

/**
 * Understanding what somebody writes, on our own server and without a language model: nothing is sent anywhere, it costs
 * nothing, and it answers in a millisecond. Roxi learned it from the ways of asking in phrases-*.ts
 * (`npx tsx scripts/roxi-learn.ts`), and docs/roxi/WRITING.md says how well, measured on questions she had never seen.
 *
 * A text becomes numbers: its words by their sound, pairs of words, pieces of words (so a misspelling still counts), what
 * the word stands for in any of our countries ("pisto", "lana" and "reales" are money), and the hints of each thing.
 * Each number then votes for every intent.
 */

/** What people call the same thing from Mexico to Panama. */
const SAME: Readonly<Record<string, string>> = table({
  money: 'dinero plata pisto lana reales billete billetes feria efectivo varos cash money dolares cordobas lempiras quetzales colones pesos sueldo salario',
  job: 'trabajo trabajos empleo chamba brete camaron laburo jale job work puesto trabajar trabajando trabaje',
  child: 'hijo hija hijos hijas nino nina ninos ninas cipote cipota cipotes chavalo chavala chavalos guila guilas patojo patoja patojos pelao pelaito bebe nene nena criatura kids son daughter',
  boss: 'jefe jefa patron patrona empleador boss empresa compania',
  landlord: 'casero dueno duena arrendador landlord propietario inquilino',
  rent: 'alquiler alquilar renta rentar arrendar rento alquilo rent',
  appliance: 'refri refrigeradora nevera frigo refrigerador lavadora cocina licuadora plancha abanico ventilador tele televisor aire',
  power: 'luz corriente electricidad energia kilovatios kwh',
  out: 'despidieron botaron corrieron echaron sacaron descansaron despedido despedida despido botar correr fired',
  phone: 'celular telefono cel movil iphone android phone celulares',
  paper: 'cedula dpi dui dni identidad',
  sell: 'vender vendo venta vendiendo vendi vende venden sell',
  buy: 'comprar compro compre compra buscar busco buy',
  owe: 'deber debe deben debo deuda deudas debiendo debia owe owes fiado fie presto preste',
  party: 'fiesta quince quinceanera boda cumpleanos bautizo pinata evento party convivio',
  food: 'comida almuerzo cena desayuno receta cocinar cocino comer cook sopa arroz frijoles pollo',
  pet: 'perro perra perrito perrita chucho gato gata gatito gatita mascota dog cat',
  buyer: 'cliente clienta clientes comprador interesado customer buyer',
  shop: 'negocio emprendimiento tienda pulperia local salon taller business comedor',
  elder: 'mama papa madre padre abuela abuelo tia tio mother father',
  wheels: 'carro moto auto vehiculo camioneta bici bicicleta car bike',
  home: 'casa apartamento cuarto vivienda terreno house room',
  couple: 'esposo esposa marido novio novia pareja ex husband',
  trip: 'viajar viaje frontera pasaporte visa migracion travel border',
  loan: 'prestamo credito cuotas interes intereses financiera banco prestan loan cooperativa pagos',
  write: 'escribir escribime redactar redactame carta nota documento papel letter write haceme',
  learn: 'aprender ensename curso clases estudiar practicar learn practice',
  howmuch: 'cuanto cuanta cuantos cuantas how much precio cuesta vale costo',
});
const STANDS_FOR = new Map<string, string[]>();
for (const [thing, words] of Object.entries(SAME)) for (const word of words.split(' ')) STANDS_FOR.set(word, [...(STANDS_FOR.get(word) ?? []), thing]);
/** What a word stands for, whatever the country: "pisto" is money. */
export const standsFor = (letters: string): readonly string[] => STANDS_FOR.get(letters) ?? [];

export const BUCKETS = 1 << 15;
/** FNV-1a: a name to one of the buckets, the same on every machine. */
function bucket(name: string): number {
  let hash = 2_166_136_261;
  for (let i = 0; i < name.length; i += 1) hash = Math.imul(hash ^ name.charCodeAt(i), 16_777_619);
  return (hash >>> 0) % BUCKETS;
}

const cues: ReadonlyArray<readonly [string, Cue[]]> = [
  ...GUIDE_IDS.map((id) => [id, cuesOf(id)] as const),
  ...Object.entries(HINTS).map(([what, lines]) => [what, readCues(lines)] as const),
];
const known: Heard[] = cues.flatMap(([, list]) => list.flatMap((cue) => [...cue.words]));
/** The hints of an intent count up to this much, and a whole one counts as this share of the rest. */
const [MOST_HINT, A_HINT, HINT_SHARE] = [1.5, 4, 0.6];
/** A single weak word is noise. */
const LEAST_HINT = 3;

/** What people put before and after what they want. Left out, unless there is nothing else: "hola" alone is a greeting. */
const MANNERS = ['hola', 'holaa', 'hello', 'hi', 'hey', 'buenas', 'buenos dias', 'buen dia', 'buenas tardes', 'buenas noches', 'roxi', 'por favor', 'porfa', 'please', 'disculpa', 'disculpe', 'perdon', 'gracias', 'muchas gracias', 'gracias de antemano', 'saludos', 'ayuda', 'una pregunta', 'una consulta', 'tengo una pregunta', 'tengo una duda', 'fijate que', 'fijese que', 'fijate', 'mira', 'mire', 'oye', 'oiga', 'amiga', 'que tal', 'como estas', 'alguien sabe', 'alguien me puede decir', 'me podes decir', 'me puedes decir', 'quisiera saber', 'quiero saber', 'queria preguntar'].map((words) => listen(words).map(({ sound }) => sound)).sort((a, b) => b.length - a.length);
function withoutManners(said: readonly Token[]): Token[] {
  let [from, to] = [0, said.length];
  for (let found = true; found; ) {
    found = false;
    for (const words of MANNERS) {
      if (to - from > words.length && words.every((word, i) => said[from + i]!.sound === word)) { from += words.length; found = true; }
      if (to - from > words.length && words.every((word, i) => said[to - words.length + i]!.sound === word)) { to -= words.length; found = true; }
    }
  }
  return said.slice(from, to);
}

/** Each group of numbers is made as long as the others, so that a long message does not weigh more than a short one. */
export type Blocks = { words: Map<number, number>; pieces: Map<number, number>; things: Map<number, number>; hints: Map<number, number> };
export function blocksOf(text: string): Blocks {
  const said = withoutManners(listen(text));
  const blocks: Blocks = { words: new Map(), pieces: new Map(), things: new Map(), hints: new Map() };
  const count = (block: Map<number, number>, name: string) => { const at = bucket(name); block.set(at, (block.get(at) ?? 0) + 1); };
  said.forEach(({ sound }, i) => {
    count(blocks.words, `w ${sound}`);
    if (i > 0) count(blocks.words, `w ${said[i - 1]!.sound} ${sound}`);
    const padded = ` ${sound} `;
    for (const size of [3, 4, 5]) for (let at = 0; at + size <= padded.length; at += 1) count(blocks.pieces, `p ${padded.slice(at, at + size)}`);
  });
  const things = said.flatMap(({ letters }) => STANDS_FOR.get(letters) ?? []);
  things.forEach((thing, i) => { count(blocks.things, `t ${thing}`); if (i > 0) count(blocks.things, `t ${things[i - 1]} ${thing}`); });
  const sure = knowing(said, known);
  for (const [what, list] of cues) {
    const score = scoreOf(list, sure);
    if (score >= LEAST_HINT) blocks.hints.set(bucket(`h ${what}`), Math.min(MOST_HINT, score / A_HINT) * HINT_SHARE);
  }
  return blocks;
}

/** The numbers of a text, given how rare each one is (0: never seen while learning, so it says nothing). */
export function numbersOf(blocks: Blocks, rarity: (at: number) => number): Array<[at: number, value: number]> {
  const out: Array<[number, number]> = [...blocks.hints];
  for (const [block, share] of [[blocks.words, 1], [blocks.pieces, 1], [blocks.things, 0.8]] as const) {
    const kept = [...block].map(([at, times]) => [at, (1 + Math.log(times)) * rarity(at)] as [number, number]).filter(([, value]) => value > 0);
    const length = Math.hypot(...kept.map(([, value]) => value)) || 1;
    for (const [at, value] of kept) out.push([at, (value / length) * share]);
  }
  return out;
}

// What she learned: for each bucket, how rare it is and its votes (packed by scripts/roxi-learn.ts).
type Learned = { of: string; rarest: number; loudest: number; rarity: string; starts: string; who: string; votes: string; base: number[] };
const memory = learned as Learned;
/** The same on the server and on a telephone. */
const bytes = (text: string) => { const said = atob(text); const out = new Uint8Array(said.length); for (let i = 0; i < said.length; i += 1) out[i] = said.charCodeAt(i); return out.buffer; };
const [rarity, starts, who, votes] = [new Uint8Array(bytes(memory.rarity)), new Uint32Array(bytes(memory.starts)), new Uint8Array(bytes(memory.who)), new Int8Array(bytes(memory.votes))];

export type Meant = { what: Intent; sure: number };
/** Did she ever hear this word while she was learning? How sure she is of a message says little when what it is about is new to her. */
export const everHeard = ({ sound }: { sound: string }): boolean => rarity[bucket(`w ${sound}`)] !== 0;
/** From 0, a word that is in everything they say, to 1: she heard it once or never. */
export const howRare = ({ sound }: { sound: string }): number => (rarity[bucket(`w ${sound}`)] || 255) / 255;
const END = '$';
/** "me_corto los_brazos" → each word, and whether it goes right after the one before. */
const inOrder = (line: string): Array<{ word: Heard | null; next: boolean }> => line.split(' ').flatMap((group) => group.split('_').map((word, i) => ({ word: word === END ? null : heard(word), next: i > 0 || word === END })));
const always = Object.entries(FIRST).map(([what, lines]) => [what as Alarm, lines.map(inOrder)] as const);
const longAgo = LONG_AGO.map(inOrder);
const [things, people] = [A_THING, A_PERSON].map((words) => words.map((word) => inOrder(word)[0]!.word!));
const any = (said: readonly Token[], words: readonly Heard[] | undefined): boolean => said.some((token) => words!.some((word) => is(token, word)));
/** What somebody went through years ago still needs care; an accident of last year needs no ambulance. */
const NOW_ONLY: readonly Alarm[] = ['gas', 'crime', 'emergency'];
/** What she learned about these is not an alarm. */
const SAD: readonly Intent[] = ['violence', 'self_harm'];
const jokes = JOKES.map((line) => listen(line).map(({ sound }) => sound));
const is = (token: Token | undefined, word: Heard): boolean => token !== undefined && (token.sound === word.sound || (word.open && token.sound.startsWith(word.sound)));

/** These words in this order, each exactly as it sounds, and not as a way of speaking. */
function together(said: readonly Token[], line: ReturnType<typeof inOrder>): boolean {
  return said.some((first, start) => {
    if (!is(first, line[0]!.word!)) return false;
    let at = start;
    const all = line.slice(1).every(({ word, next }) => {
      if (word === null) return at === said.length - 1;
      const found = said.slice(at + 1, at + 2 + (next ? 0 : GAP)).findIndex((token) => is(token, word));
      at += found + 1;
      return found >= 0;
    });
    return all && !jokes.some((joke) => joke.every((sound, i) => said[at + 1 + i]?.sound === sound));
  });
}
/** For whoever reads other things by their exact words (scam.ts). */
export type Exact = ReturnType<typeof inOrder>;
export const [exact, says] = [inOrder, together];

/**
 * While she learned, a number was only what is dialled in an emergency, and "me llamo" sounded like calling for one. People say
 * both every day. Matches "di un número equivocado" and "Me llamo Raúl"; rejects "numerosos". Tester: https://regex101.com/?flavor=javascript&flags=giu&regex=%28%3F%3C%21%5Cp%7BL%7D%29%28%3F%3An%5Bu%C3%BA%5Dmeros%3F%7Cme%20llam%5Bo%C3%B3%5D%29%28%3F%21%5Cp%7BL%7D%29
 */
const EVERY_DAY = /(?<!\p{L})(?:n[uú]meros?|me llam[oó])(?!\p{L})/giu;
/** They ask whom to call, or name who comes. Matches "¿a qué número llamo?" and "número de la policía"; rejects "me llamo Raúl". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%28%3F%3C%21%5Cp%7BL%7D%7Cme%20%29llam%28%3F%3Ao%7Car%7Camos%29%28%3F%21%5Cp%7BL%7D%29%7Cpolic%5Bi%C3%AD%5Da%7Cbombero%7Cambulancia%7Cemergencia%7Cpatrulla%7Ccruz%20roja */
const TO_CALL = /(?<!\p{L}|me )llam(?:o|ar|amos)(?!\p{L})|polic[ií]a|bombero|ambulancia|emergencia|patrulla|cruz roja/iu;

/** As much as anybody types about one thing. */
export const LONGEST = 600;
/** And of a message that somebody was sent, and pastes here to ask if it is a fraud. */
export const LONGEST_PASTED = 2000;

/** What it may be, the likeliest first, with how sure she is (0 to 1). */
export function hear(text: string, limit = 4): Meant[] {
  const short = text.slice(0, LONGEST);
  const said = listen(short);
  if (said.length === 0) return [];
  // Danger is heard first, whatever else the message says.
  const past = longAgo.some((line) => together(said, line));
  const broken = any(said, things) && !any(said, people);
  for (const [what, list] of always) if (!((past || broken) && NOW_ONLY.includes(what)) && list.some((line) => together(said, line))) return [{ what, sure: 1 }];
  const totals = Float64Array.from(memory.base);
  for (const [at, value] of numbersOf(blocksOf(short), (one) => (rarity[one]! / 255) * memory.rarest)) {
    for (let i = starts[at]!; i < starts[at + 1]!; i += 1) totals[who[i]!]! += (votes[i]! / 127) * memory.loudest * value;
  }
  const highest = Math.max(...totals);
  const weights = [...totals].map((total) => Math.exp(total - highest));
  const all = weights.reduce((sum, weight) => sum + weight, 0);
  // A sad message without any of the words above is somebody who needs to be listened to, not an alarm.
  const meant = new Map<Intent, number>();
  weights.forEach((weight, i) => { const what = SAD.includes(INTENTS[i]!) ? 'company' : INTENTS[i]!; meant.set(what, (meant.get(what) ?? 0) + weight / all); });
  const heardAs = [...meant].map(([what, sure]) => ({ what, sure })).sort((a, b) => b.sure - a.sure).slice(0, limit);
  // It has to sound like an emergency without those words too.
  const rest = heardAs[0]!.what === 'emergency' && !TO_CALL.test(short) ? short.replace(EVERY_DAY, ' ') : short;
  if (rest === short) return heardAs;
  const again = hear(rest, limit);
  return again[0]?.what === 'emergency' ? heardAs : again;
}
