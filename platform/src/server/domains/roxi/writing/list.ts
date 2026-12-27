import { listen, plain } from '../guides/listen';
import { capital, findWords, firstOf, words } from './text';

/**
 * The shopping list, said as it comes: "apunta arroz, dos libras de queso y jabón", "ya compré el arroz, me costó 38", "¿qué me
 * falta?" (docs/roxi/LIST.md). It only reads and works out what the list becomes; where it is kept is not its business, so
 * the page uses it too, in a market without signal.
 */
export type Thing = { what: string; done?: true; price?: number };
/** What they buy again and again, and how many times they have. */
export type Often = Record<string, number>;
export type List = { things: Thing[]; often: Often };
export type ListOrder =
  | { how: 'add'; things: Thing[] }
  | { how: 'got'; things: Thing[] }
  | { how: 'take'; things: Thing[] }
  | { how: 'price'; things: Thing[] }
  | { how: 'show' } | { how: 'empty' } | { how: 'tidy' };
export const NO_LIST: List = { things: [], often: {} };
/** So that a list is a list: nobody's shopping has more. */
export const MOST_THINGS = 120;
const [LONGEST_THING, MOST_OFTEN, DEAREST] = [60, 150, 10_000_000];

/** "Estoy lista" and "lista de precios" are not it. */
const THE_LIST = ['lista de compras', 'lista de las compras', 'lista de la compra', 'lista del mandado', 'lista de mandado', 'lista del mandadito', 'lista del super', 'lista del supermercado', 'lista del mercado', 'lista del diario', 'lista para el super', 'lista para el mercado', 'mi lista', 'la lista', 'una lista', 'esa lista', 'lista nueva', 'nueva lista', 'shopping list', 'grocery list', 'my list', 'the list'];
const ANOTHER_LIST = ['lista de precios', 'lista de tareas', 'lista de pendientes', 'lista de espera', 'lista de clientes', 'lista de invitados', 'lista de utiles', 'lista de productos', 'lista de trabajo', 'lista negra', 'ya esta lista', 'estoy lista'];
const ADD = ['apuntame', 'apuntate', 'apunta', 'anotame', 'anotate', 'anota', 'agregame', 'agregale', 'agrega', 'anadile', 'anadele', 'anade', 'poneme', 'ponele', 'ponme', 'ponle', 'pone', 'pon', 'mete', 'metele', 'incluye', 'inclui', 'sumale', 'suma', 'necesito comprar', 'tengo que comprar', 'hay que comprar', 'quiero comprar', 'me falta', 'me faltan', 'falta', 'faltan', 'tambien', 'haceme', 'hazme', 'hace', 'haz', 'escribi', 'escribe', 'add', 'put', 'write down', 'i need', 'que hay que comprar'];
const GOT = ['ya compre', 'ya lo compre', 'ya la compre', 'ya los compre', 'ya las compre', 'ya tengo', 'ya llevo', 'ya agarre', 'ya eche', 'compre', 'tachame', 'tacha', 'marca', 'got', 'bought', 'i have'];
const TAKE = ['quitame', 'quitale', 'quita', 'borrame', 'borra', 'sacame', 'saca', 'elimina', 'ya no necesito', 'ya no quiero', 'remove', 'delete', 'take off'];
const SHOW = ['que llevo', 'que hay', 'que tengo', 'que me falta', 'que falta', 'que me queda', 'cuanto llevo', 'cuanto va', 'cuanto es', 'cuanto suma', 'leeme', 'lee', 'leer', 'mostrame', 'muestrame', 'ver', 'abrir', 'abre', 'abri', 'dame', 'decime', 'dime', 'cual es', 'ensename', 'what is on', 'what do i need', 'show', 'read', 'open'];
const EMPTY = ['borra', 'borrar', 'borrame', 'vacia', 'vaciar', 'limpia', 'elimina', 'empezar', 'empeza', 'empieza', 'otra', 'nueva', 'clear', 'empty', 'new', 'delete'];
const TIDY = ['quita lo comprado', 'borra lo comprado', 'quita lo que ya compre', 'borra lo que ya compre', 'quita lo tachado', 'borra lo tachado', 'clear what i bought'];
const COST = ['me costo', 'me costaron', 'costo', 'costaron', 'cuesta', 'cuestan', 'vale', 'valen', 'esta a', 'estan a', 'cost', 'costs'];
/** Between the order and the thing, or after it. */
const LOOSE = new Set(['en', 'a', 'al', 'de', 'del', 'mi', 'la', 'el', 'los', 'las', 'lista', 'que', 'por', 'favor', 'porfa', 'porfavor', 'roxi', 'hola', 'con', 'para', 'y', 'e', 'tambien', 'un', 'poco', 'me', 'ya', 'super', 'supermercado', 'mercado', 'mandado', 'compras', 'compra', 'diario', 'una', 'esto', 'nueva', 'to', 'my', 'the', 'list', 'shopping', 'grocery', 'please', 'and', 'on', 'some', 'comprar', 'necesito', 'semana', 'quincena', 'casa', 'hoy', 'week']);
/** These begin the name of a thing: "un cartón de huevos", "una libra de queso". */
const MEASURES = new Set(['libra', 'libras', 'media', 'medio', 'kilo', 'kilos', 'litro', 'litros', 'galon', 'galones', 'bolsa', 'bolsas', 'bolsita', 'caja', 'cajas', 'cajilla', 'carton', 'docena', 'docenas', 'paquete', 'paquetes', 'lata', 'latas', 'frasco', 'botella', 'botellas', 'barra', 'barras', 'rollo', 'rollos', 'quintal', 'onza', 'onzas', 'pana', 'manojo', 'mano', 'cabeza', 'racimo', 'sobre', 'sobres', 'unidad', 'unidades', 'par', 'gallina', 'pina', 'sandia', 'escoba', 'pound', 'dozen', 'bag', 'box', 'bottle']);

/** What separates two things. Matches the "," of "arroz, jabón" and the " y " of "pan y leche"; rejects the "y" of "yuca" and the one of "2 libras y media de queso". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5Cs%2A%5B%2C%3B%5Cn%2B%E2%80%A2%5D%5Cs%2A%7C%5Cs%2B-%5Cs%2B%7C%5Cs%2B%28%3F%3Ay%7Ce%7Cand%29%5Cs%2B%28%3F%21%28%3F%3Amedi%5Bao%5D%7Ccuarto%7Chalf%29%5Cs%29 */
const APART = /\s*[,;\n+•]\s*|\s+-\s+|\s+(?:y|e|and)\s+(?!(?:medi[ao]|cuarto|half)\s)/i;
/** What it costs, at the end. Matches "a 38", "38 córdobas" and "C$38.50" in "arroz a 38"; rejects "2 libras". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%28%3F%3A%28%3F%3A%5Csa%7C%5Csen%7C%5Csde%7C%5Cspor%7C%3A%29%5Cs*%7C%5Cs%29%28%3F%3A%5BCLQ%5D%3F%5B%24%E2%82%A1%5D%7C%5BLQ%5D%28%3F%3D%5Cd%29%29%3F%5Cs*%28%5Cd%5B%5Cd%2C%5D*%28%3F%3A%5C.%5Cd%7B1%2C2%7D%29%3F%29%5Cs*%28c%5B%C3%B3o%5Drdobas%3F%7Clempiras%3F%7Cquetzal%28%3F%3Aes%29%3F%7Ccolon%28%3F%3Aes%29%3F%7Cd%5B%C3%B3o%5Dlar%28%3F%3Aes%29%3F%7Cbalboas%3F%7Cpesos%3F%29%3F%5C.%3F%24 */
const PRICE = /(?:(?:\sa|\sen|\sde|\spor|:)\s*|\s)(?:[CLQ]?[$₡]|[LQ](?=\d))?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(c[óo]rdobas?|lempiras?|quetzal(?:es)?|colon(?:es)?|d[óo]lar(?:es)?|balboas?|pesos?)?\.?$/iu;
/** What says that the number is money. Matches " a 38" and "$38"; rejects " 38". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%5Cs%28%3F%3Aa%7Cen%7Cpor%29%5Cs%2B%5B%5E%5Cs%5D*%24%7C%5B%24%E2%82%A1%3A%5D */
const AS_MONEY = /\s(?:a|en|por)\s+[^\s]*$|[$₡:]/iu;

/** One thing, with its price if they said it. `known`: a number alone after it is what it costs ("arroz 38"). */
function thingIn(piece: string, known = false): Thing | null {
  let text = piece.trim();
  let price: number | undefined;
  const cost = firstOf(words(text).map((word) => plain(word)), COST);
  if (cost) {
    const raw = words(text);
    const value = Number((raw.slice(cost.end).find((word) => Number.isFinite(Number(word.replaceAll(',', '')))) ?? '').replaceAll(',', ''));
    if (value > 0) { price = value; text = raw.slice(0, cost.at).join(' '); }
  } else {
    const found = text.match(PRICE);
    if (found && (found[2] || AS_MONEY.test(found[0]) || known)) { price = Number(found[1]!.replaceAll(',', '')); text = text.slice(0, found.index); }
  }
  const raw = words(text);
  let said = raw.map((word) => plain(word));
  let from = 0;
  while (from < said.length && LOOSE.has(said[from]!) && !(['un', 'una'].includes(said[from]!) && MEASURES.has(said[from + 1] ?? ''))) from += 1;
  let end = said.length;
  while (end > from && LOOSE.has(said[end - 1]!)) end -= 1;
  said = said.slice(from, end);
  const what = capital(raw.slice(from, end).join(' ').slice(0, LONGEST_THING).trim());
  if (!what || said.every((word) => Number.isFinite(Number(word)))) return null;
  return { what, ...(price !== undefined && price > 0 && price < DEAREST ? { price: Math.round(price * 100) / 100 } : {}) };
}
/** "El queso, me costó 95" is one thing. Matches the "," of ", me costó"; rejects the one of ", jabón". Tester: https://regex101.com/?flavor=javascript&flags=gi&regex=%5Cs*%5B%2C%3B%5D%5Cs*%28%3F%3D%28%3F%3Ame%5Cs%2B%29%3F%28%3F%3Acost%5B%C3%B3o%5D%7Ccostaron%7Ccuestan%3F%7Cvalen%3F%29%5Cs%29 */
const ITS_COST = /\s*[,;]\s*(?=(?:me\s+)?(?:cost[óo]|costaron|cuestan?|valen?)\s)/gi;
const thingsIn = (text: string, known = false): Thing[] => text.replace(ITS_COST, ' ').split(APART).flatMap((piece) => thingIn(piece, known) ?? []).slice(0, MOST_THINGS);

/** The words of the message without the order and without the name of the list. */
function rest(text: string, orders: readonly string[]): string {
  let left = text;
  // "Anota que hay que comprar gas" has two.
  for (let twice = 0; twice < 2; twice += 1) for (const name of [...orders].sort((a, b) => b.length - a.length)) {
    const raw = words(left);
    const at = findWords(raw.map((word) => plain(word)), name);
    // Only at its beginning: "apunta" in the middle is part of something else.
    if (at < 0 || at > 3) continue;
    left = cut(left, raw, at, at + name.split(' ').length);
    break;
  }
  for (const name of THE_LIST) {
    const raw = words(left);
    const at = findWords(raw.map((word) => plain(word)), name);
    if (at >= 0) left = cut(left, raw, at, at + name.split(' ').length);
  }
  return left;
}
/** Takes these words out of the sentence and leaves its commas. */
function cut(text: string, raw: readonly string[], from: number, end: number): string {
  let [at, start, stop] = [0, 0, text.length];
  raw.forEach((word, i) => { const here = text.normalize('NFC').indexOf(word, at); if (i === from) start = here; at = here + word.length; if (i === end - 1) stop = at; });
  return `${text.normalize('NFC').slice(0, start)} ${text.normalize('NFC').slice(stop)}`;
}

/** "Apunta arroz, queso y jabón": to write down what is bought at a shop is the list, though they do not name it. */
const JOT = ['apuntame', 'apuntate', 'apunta', 'anotame', 'anotate', 'anota', 'agregame', 'agrega', 'anade', 'anadele', 'write down', 'jot down', 'add'];
const TO_BUY = ['necesito comprar', 'tengo que comprar', 'hay que comprar', 'que comprar', 'i need to buy'];
/** Money that moves is the notebook's (notebook.ts): "apunta que vendí queso", "anota 200 de arroz". */
const OF_THE_BOOK = new Set('vendi vendio vendimos vender venta ventas debe deben debo fiado fie fiaron gaste gasto gastos pague pago pagos cobre cobrar sold owes spent paid sale'.split(' '));
/** "Anota el papel de la moto" is not for the shop. */
const NOT_BOUGHT = new Set('moto carro placa cedula cita doctor doctora telefono numero direccion nombre cumpleanos clave receta cuenta'.split(' '));
/** An amount of money and not of things. Matches "200 de arroz"; rejects "3 de queso". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%5Cd%7B2%2C%7D%5Cs%2Bde%5Cs */
const SPENT_ON = /^\d{2,}\s+de\s/i;
/** What is bought every week in Central America, by the names it has here. */
const SHOPPING = 'arroz frijol frijoles aceite azucar sal cafe leche queso cuajada crema mantequilla margarina huevo huevos blanquillos pan tortilla tortillas masa harina maiz maseca avena pasta espagueti fideos sopa sopas atun sardina pollo carne res cerdo chancho pescado camarones jamon salchicha chorizo mortadela tomate jitomate cebolla ajo chiltoma chile papa papas yuca zanahoria repollo lechuga pepino ayote guicoy guisquil chayote pataste ejote ejotes brocoli culantro cilantro perejil hierbabuena apio limon limones naranja naranjas banano bananos guineo guineos platano platanos pina papaya sandia melon mango mangos aguacate aguacates manzana manzanas uvas fresas jocotes elote elotes malanga quequisque camote consome cubitos salsa mayonesa mostaza vinagre pimienta canela achiote comino galletas cereal corn flakes dulce miel jalea gelatina jugo jugos refresco refrescos gaseosa gaseosas agua hielo te jabon detergente cloro suavizante desinfectante escoba trapeador lampazo esponja bolsas servilletas papel shampoo champu acondicionador pasta cepillo desodorante toallas panales candelas fosforos foco focos bombillo bombillos bateria baterias gas pastillas alcohol algodon concentrado rice beans oil sugar salt coffee milk cheese butter egg eggs bread flour corn tuna chicken meat beef pork fish ham tomato tomatoes onion onions garlic potato potatoes carrot carrots cabbage lemon lemons orange oranges banana bananas plantain plantains pineapple avocado apple apples soap bleach shampoo toothpaste diapers napkins batteries water juice'.split(' ');
let shopping: Set<string> | undefined;
/** Is it named after something of those? "Dos libras de queso seco" is; "la placa de la moto" is not. */
const atTheShop = ({ what }: Thing): boolean => { shopping ??= new Set(SHOPPING.flatMap((word) => core(word))); return shopping.has(core(what)[0] ?? ''); };
function unnamed(text: string, said: readonly string[]): ListOrder | null {
  if (text.includes('?') || said.some((word) => OF_THE_BOOK.has(word) || NOT_BOUGHT.has(word))) return null;
  const orders = [JOT, TO_BUY].find((some) => { const found = firstOf(said, some); return found !== null && found.at <= 3; });
  if (!orders) return null;
  const things = thingsIn(rest(text, orders));
  // "Anota gas 350" is what it cost them.
  if (things.some(({ what }) => PRICE.test(what) || SPENT_ON.test(what))) return null;
  // "Necesito comprar leche" may be asking where: with two things it is what they have to bring.
  const enough = orders === JOT ? 1 : 2;
  return things.length >= enough && things.every(({ price }) => price === undefined) && things.filter(atTheShop).length * 2 >= things.length ? { how: 'add', things } : null;
}

/** `talking`: they were already with the list, so its name is not needed. */
export function listIn(text: string, talking: boolean): ListOrder | null {
  const said = words(text).map((word) => plain(word));
  if (firstOf(said, ANOTHER_LIST)) return null;
  const named = firstOf(said, THE_LIST);
  if (!named && !talking) return unnamed(text, said);
  if (firstOf(said, TIDY)) return { how: 'tidy' };
  const early = (orders: readonly string[]) => { const found = firstOf(said, [...orders].sort((a, b) => b.length - a.length)); return found && found.at <= 3 ? found : null; };
  // "Borra la lista" is all of it, and "borra el jabón de la lista" is one thing.
  if (named && early(EMPTY) && !thingsIn(rest(text, EMPTY)).length) return { how: 'empty' };
  for (const [how, orders] of [['take', TAKE], ['got', GOT]] as const) {
    if (!early(orders)) continue;
    const things = thingsIn(rest(text, orders));
    return things.length ? { how, things } : null;
  }
  if (talking && (firstOf(said, COST) || (!early(ADD) && said.length <= 5 && !named))) {
    const things = thingsIn(text, true);
    if (things.length && things.every(({ price }) => price !== undefined)) return { how: 'price', things };
  }
  // "¿Qué me falta?" is a question, and "me falta jabón" is not.
  if (early(SHOW) && (named || said.length <= 5) && !(early(ADD) && !text.includes('?') && !said.includes('que') && !said.includes('cuanto'))) return { how: 'show' };
  if (early(ADD) || (named && named.at <= 3)) {
    const things = thingsIn(rest(text, ADD));
    return things.length ? { how: 'add', things } : named ? { how: 'show' } : null;
  }
  // "Y leche", "arroz, frijoles, aceite", when they are making it.
  if (talking && !text.includes('?') && (APART.test(text.trim()) || said[0] === 'y')) { const things = thingsIn(text); return things.length ? { how: 'add', things } : null; }
  return null;
}

/** "Tomates" and "tomate", "limones" and "limón": without the "s", and then without the "e". */
function one(sound: string): string {
  const single = sound.length > 3 && sound.endsWith('s') ? sound.slice(0, -1) : sound;
  return single.length > 3 && single.endsWith('e') ? single.slice(0, -1) : single;
}
/** The same thing, however it is written: "Frijoles" and "frijol", "2 libras de queso" and "el queso". */
const NUMBERS = new Set('un una dos tres cuatro cinco seis siete ocho nueve diez docena docenas medio media one two three'.split(' '));
const core = (what: string): string[] => listen(what).filter(({ letters }) => !LOOSE.has(letters) && !MEASURES.has(letters) && !NUMBERS.has(letters) && !Number.isFinite(Number(letters))).map(({ sound }) => one(sound));
export function same(a: string, b: string): boolean {
  const [one, two] = [core(a), core(b)];
  return one.length > 0 && one.join(' ') === two.join(' ');
}
/** "El queso" when there is only one cheese. */
function find(things: readonly Thing[], what: string): number {
  const exact = things.findIndex((thing) => same(thing.what, what));
  if (exact >= 0) return exact;
  const said = core(what);
  const near = things.flatMap((thing, i) => { const known = core(thing.what); return said.length && known.length && (said.every((part) => known.includes(part)) || known.every((part) => said.includes(part))) ? [i] : []; });
  return near.length === 1 ? near[0]! : -1;
}

export type Changed = { list: List; /** Those of the order that were done, as they are on the list. */ did: string[]; /** Those that were not there. */ missed: string[] };
export function applyList(list: List, order: ListOrder): Changed {
  const things = list.things.map((thing) => ({ ...thing }));
  const often = { ...list.often };
  const [did, missed]: [string[], string[]] = [[], []];
  const bought = (gone: readonly Thing[]) => gone.filter(({ done }) => done).forEach(({ what }) => { const name = Object.keys(often).find((one) => same(one, what)) ?? what; often[name] = (often[name] ?? 0) + 1; });
  const least = (all: Often): Often => Object.fromEntries(Object.entries(all).sort((a, b) => b[1] - a[1]).slice(0, MOST_OFTEN));
  if (order.how === 'show') return { list, did, missed };
  if (order.how === 'empty') { bought(things); return { list: { things: [], often: least(often) }, did, missed }; }
  if (order.how === 'tidy') { bought(things); return { list: { things: things.filter(({ done }) => !done), often: least(often) }, did: things.filter(({ done }) => done).map(({ what }) => what), missed }; }
  for (const thing of order.things) {
    const at = order.how === 'add' ? things.findIndex((one) => same(one.what, thing.what)) : find(things, thing.what);
    if (order.how === 'add') {
      if (at >= 0) things[at] = { ...things[at]!, what: thing.what.length > things[at]!.what.length ? thing.what : things[at]!.what, ...(thing.price === undefined ? {} : { price: thing.price }), done: undefined };
      else if (things.length < MOST_THINGS) things.push({ ...thing });
      did.push(thing.what);
    } else if (at < 0) missed.push(thing.what);
    else if (order.how === 'take') { did.push(things[at]!.what); things.splice(at, 1); }
    else { things[at] = { ...things[at]!, ...(order.how === 'got' ? { done: true as const } : {}), ...(thing.price === undefined ? {} : { price: thing.price }) }; did.push(things[at]!.what); }
  }
  return { list: { things: things.map(({ what, done, price }) => ({ what, ...(done ? { done } : {}), ...(price === undefined ? {} : { price }) })), often }, did, missed };
}

/** Two telephones of the same person, or what they had before they had an account: nothing is lost. */
export function joinLists(one: List, two: List): List {
  const things = one.things.map((thing) => { const other = two.things.find(({ what }) => same(what, thing.what)); return { ...thing, ...(thing.price === undefined && other?.price !== undefined ? { price: other.price } : {}) }; });
  const often = { ...one.often };
  for (const [what, times] of Object.entries(two.often)) { const name = Object.keys(often).find((known) => same(known, what)) ?? what; often[name] = Math.max(often[name] ?? 0, times); }
  return { things: [...things, ...two.things.filter(({ what }) => !one.things.some((thing) => same(thing.what, what)))].slice(0, MOST_THINGS), often };
}

/** What they buy again and again and is not on the list. */
export const usual = ({ things, often }: List, most = 6): string[] => Object.entries(often).filter(([what, times]) => times > 0 && !things.some((thing) => same(thing.what, what))).sort((a, b) => b[1] - a[1]).slice(0, most).map(([what]) => what);
export const total = (things: readonly Thing[], done?: boolean): number => Math.round(things.filter((thing) => done === undefined || Boolean(thing.done) === done).reduce((sum, { price = 0 }) => sum + price * 100, 0)) / 100;

/** What comes from outside, made into a list or nothing. */
export function readList(value: unknown): List {
  const given = (value ?? {}) as { things?: unknown; often?: unknown };
  const things = (Array.isArray(given.things) ? given.things : []).slice(0, MOST_THINGS).flatMap((thing: unknown): Thing[] => {
    const { what, done, price } = (thing ?? {}) as Record<string, unknown>;
    if (typeof what !== 'string' || !what.trim()) return [];
    return [{ what: what.trim().slice(0, LONGEST_THING), ...(done === true ? { done } : {}), ...(typeof price === 'number' && price > 0 && price < DEAREST ? { price: Math.round(price * 100) / 100 } : {}) }];
  });
  const often = given.often && typeof given.often === 'object' && !Array.isArray(given.often) ? Object.fromEntries(Object.entries(given.often).filter(([what, times]) => what.length <= LONGEST_THING && Number.isInteger(times) && (times as number) > 0).slice(0, MOST_OFTEN)) as Often : {};
  return { things, often };
}
