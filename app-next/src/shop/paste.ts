/**
 * "Trae tus anuncios": the member pastes the text of something they already sell elsewhere (a
 * WhatsApp status, a group post) and the sell form fills itself. No AI and no server: plain
 * rules over the member's own words, so it works offline and costs nothing. It fills only what
 * it is sure of and leaves the rest empty for the member; the form is still theirs to check and
 * publish.
 */

/** The server's Mercadito limits (platform/src/config/business-rules.ts, MERCADITO_RULES). */
export const TITLE_MAX = 90;
export const DESCRIPTION_MAX = 4000;

export type PastedListing = { title?: string; description?: string; price?: string; /** The money it was said in: a code, or "$" when it only says that. */ currency?: string; category?: string; condition?: string };

/**
 * "Vendo" / "Se vende" / "Remato" opening a title, with what follows it. Matches "Vendo iPhone 12"
 * and "SE VENDE: moto"; rejects "Vendedora de ropa".
 * Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%28%3F%3Ase%5Cs%2B%29%3F%28%3F%3Avendo%7Cvende%7Cremato%7Cremata%29%5Cb%5B%5Cs%3A%2C.-%5D*
 */
const SELLING_OPENER = /^(?:se\s+)?(?:vendo|vende|remato|remata)\b[\s:,.-]*/i;

/**
 * A price after a currency mark: C$, US$, $, Q, L, Lps, ₡, B/., or a code. Matches "C$ 1,500",
 * "Q.250", "Lps 3,000", "₡15.000", "USD 40"; rejects "Calle 5" and "12 GB".
 * Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%28%3F%3AC%5C%24%7CUS%5C%24%7C%5C%24%7C%E2%82%A1%7CB%5C%2F%5C.%7C%5CbQ%5C.%3F%7C%5CbLps%5C.%3F%7C%5CbL%5C.%3F%7C%5Cb%28%3F%3AUSD%7CNIO%7CGTQ%7CHNL%7CCRC%7CPAB%7CMXN%29%5Cb%29%5Cs%2A%28%5Cd%5B%5Cd.%2C%5D%2A%29
 */
const PRICE_AFTER_MARK = /(?:C\$|US\$|\$|₡|B\/\.|\bQ\.?|\bLps\.?|\bL\.?|\b(?:USD|NIO|GTQ|HNL|CRC|PAB|MXN)\b)\s*(\d[\d.,]*)/i;

/**
 * A price before a currency word, or after "precio". Matches "1500 córdobas", "250 quetzales",
 * "precio: 800"; rejects "3 cuartos".
 * Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%28%5Cd%5B%5Cd.%2C%5D%2A%29%5Cs%2A%28%3F%3Ac%C3%B3rdobas%3F%7Ccordobas%3F%7Cd%C3%B3lares%7Cdolares%7Cquetzales%7Clempiras%7Ccolones%7Cpesos%7Cbalboas%7Cusd%29%5Cb%7Cprecio%5Cs%2A%3A%3F%5Cs%2A%28%5Cd%5B%5Cd.%2C%5D%2A%29
 */
const PRICE_AROUND_WORD = /(\d[\d.,]*)\s*(?:córdobas?|cordobas?|dólares|dolares|quetzales|lempiras|colones|pesos|balboas|usd)\b|precio\s*:?\s*(\d[\d.,]*)/i;

/**
 * A thousands separator: a dot or comma followed by exactly three digits and then the end or
 * another separator. Matches the "," in "1,500" and both dots in "1.250.000"; leaves "12.50" alone.
 * Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B.%2C%5D%28%3F%3D%5Cd%7B3%7D%28%3F%3A%5B.%2C%5D%7C%24%29%29
 */
const THOUSANDS_SEPARATOR = /[.,](?=\d{3}(?:[.,]|$))/g;

/**
 * Words that say what state the thing is in. Order matters: "como nuevo" before "nuevo".
 * Each matches the word on its own, e.g. "seminuevo" or "en buen estado", never inside another word.
 */
const CONDITIONS: readonly (readonly [string, RegExp])[] = [
  // "como nuevo", "seminuevo", "poco uso". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5Cb%28%3F%3Acomo%5Cs%2Bnuev%5Boa%5Ds%3F%7Csemi%5Cs%2A-%3F%5Cs%2Anuev%5Boa%5Ds%3F%7Cpoco%5Cs%2Buso%29%5Cb
  ['like_new', /\b(?:como\s+nuev[oa]s?|semi\s*-?\s*nuev[oa]s?|poco\s+uso)\b/i],
  // "para repuesto", "para piezas". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5Cbpara%5Cs%2B%28%3F%3Arepuestos%3F%7Cpiezas%29%5Cb
  ['for_parts', /\bpara\s+(?:repuestos?|piezas)\b/i],
  // "nuevo", "nueva", "nuevos", "sin estrenar". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5Cb%28%3F%3Anuev%5Boa%5Ds%3F%7Csin%5Cs%2Bestrenar%29%5Cb
  ['new', /\b(?:nuev[oa]s?|sin\s+estrenar)\b/i],
  // "usado", "usada", "de segunda", "en buen estado". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5Cb%28%3F%3Ausad%5Boa%5Ds%3F%7Cde%5Cs%2Bsegunda%7Cen%5Cs%2Bbuen%5Cs%2Bestado%29%5Cb
  ['used', /\b(?:usad[oa]s?|de\s+segunda|en\s+buen\s+estado)\b/i],
];

/**
 * Words that point to one of the Mercadito's categories (mobile/src/roxi/tools.ts,
 * LISTING_CATEGORIES). The first category with a whole-word match wins; none, and the member picks.
 */
const CATEGORY_WORDS: readonly (readonly [string, readonly string[]])[] = [
  ['vehicles', ['carro', 'auto', 'moto', 'motocicleta', 'camioneta', 'vehículo', 'vehiculo', 'pickup', 'toyota', 'honda', 'nissan', 'hyundai']],
  ['real_estate', ['casa', 'apartamento', 'terreno', 'lote', 'alquiler', 'alquilo', 'cuarto', 'local', 'finca', 'manzanas']],
  ['electronics', ['celular', 'teléfono', 'telefono', 'iphone', 'samsung', 'xiaomi', 'laptop', 'computadora', 'televisor', 'tv', 'tablet', 'ipad', 'consola', 'playstation', 'ps5', 'xbox', 'audífonos', 'audifonos', 'parlante', 'cámara', 'camara']],
  ['fashion', ['ropa', 'zapatos', 'tenis', 'vestido', 'camisa', 'blusa', 'pantalón', 'pantalon', 'bolso', 'cartera', 'reloj', 'gorra']],
  ['home', ['mueble', 'muebles', 'cama', 'sofá', 'sofa', 'mesa', 'silla', 'refrigeradora', 'refri', 'cocina', 'estufa', 'lavadora', 'licuadora', 'ropero', 'colchón', 'colchon', 'abanico']],
  ['sports', ['bicicleta', 'bici', 'pesas', 'balón', 'balon', 'gimnasio', 'patineta', 'raqueta']],
  ['services', ['servicio', 'servicios', 'reparación', 'reparacion', 'reparo', 'clases', 'instalación', 'instalacion']],
];

/**
 * One word of the text, letters with their accents and digits. Matches "teléfono" and "ps5" in
 * "Vendo teléfono, ps5".
 * Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5B%5Cp%7BL%7D%5Cp%7BN%7D%5D%2B
 */
const WORD = /[\p{L}\p{N}]+/gu;

/**
 * Windows and old Mac line endings, to turn into plain "\n". Matches "\r\n" and a lone "\r"; leaves "\n".
 * Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cr%5Cn%3F
 */
const CARRIAGE_RETURN = /\r\n?/g;

/**
 * A separator left dangling at the end of a number, as in "1,500." at the end of a sentence.
 * Matches the "." in "1500."; leaves "1500".
 * Tester: https://regex101.com/?flavor=javascript&regex=%5B.%2C%5D%24
 */
const TRAILING_SEPARATOR = /[.,]$/;

/**
 * Where a name ends when somebody wrote everything on one line: at the end of a sentence, at a dash between spaces, or before a
 * price. Matches the ". " in "Bici aro 26. Poco uso", the " - " in "Mesa - 6 sillas"; leaves "12.5" and "semi-nuevo" whole.
 * Tester: https://regex101.com/?flavor=javascript&regex=%5B.%21%3B%7C%5D%5Cs%7C%5Cs%5B-%E2%80%93%E2%80%94%5D%5Cs%7C%5B.%21%3B%5D%24
 */
const NAME_ENDS = /[.!;|]\s|\s[-–—]\s|[.!;]$/;

/** The name of the thing, out of a first line that may say much more. */
function nameIn(line: string): string {
  const price = PRICE_AFTER_MARK.exec(line);
  const before = price && price.index >= TITLE_MIN ? line.slice(0, price.index) : line;
  const end = before.search(NAME_ENDS);
  const name = (end < 0 ? before : before.slice(0, end)).replace(LOOSE_END, '').trim();
  return name.length >= TITLE_MIN ? name : line;
}
/** What is left hanging when a line is cut before its price: "Mesa de pino," or "Moto precio:". Matches ",", " en", " a", " precio:" at the end; leaves "Mesa de pino". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%28%3F%3A%5Cs%2B%28%3F%3Aen%7Ca%7Cpor%7Cprecio%29%29%3F%5B%5Cs%2C%3A%3B%28-%5D%2A%24 */
const LOOSE_END = /(?:\s+(?:en|a|por|precio))?[\s,:;(-]*$/i;

/** A first line that is only a price, with fewer letters than this left, is no title. */
const TITLE_MIN = 4;

/** Reads a pasted ad into whatever sell-form fields it can be sure of. */
export function readPasted(text: string): PastedListing {
  const clean = text.replace(CARRIAGE_RETURN, '\n').trim();
  if (!clean) return {};
  const lines = clean.split('\n').map((line) => line.trim()).filter(Boolean);
  const out: PastedListing = {};

  const first = (lines[0] ?? '').replace(SELLING_OPENER, '').trim();
  const titleLine = priceOf(first) && first.replace(PRICE_AFTER_MARK, '').trim().length < TITLE_MIN ? '' : first;
  const name = nameIn(titleLine);
  if (titleLine) out.title = capitalise(name).slice(0, TITLE_MAX).trim();
  // Nothing they said is lost: what the name left out stays in the description.
  const rest = titleLine && name === titleLine ? lines.slice(1).join('\n') : lines.join('\n');
  if (rest.trim()) out.description = rest.trim().slice(0, DESCRIPTION_MAX);
  else if (out.title) out.description = clean.slice(0, DESCRIPTION_MAX);

  const price = priceOf(clean);
  if (price) out.price = price;
  const money = price && moneyIn(clean);
  if (money) out.currency = money;
  const condition = CONDITIONS.find(([, pattern]) => pattern.test(clean));
  if (condition) out.condition = condition[0];
  const words = new Set((clean.toLowerCase().match(WORD) ?? []));
  const category = CATEGORY_WORDS.find(([, list]) => list.some((word) => words.has(word)));
  if (category) out.category = category[0];
  return out;
}

/** The first price in the text, in whole units without separators ("1,500" → "1500"); undefined if none. */
export function priceOf(text: string): string | undefined {
  const marked = PRICE_AFTER_MARK.exec(text);
  const worded = PRICE_AROUND_WORD.exec(text);
  const raw = marked?.[1] ?? worded?.[1] ?? worded?.[2];
  if (!raw) return undefined;
  const value = amountIn(raw);
  return Number.isFinite(value) && value > 0 ? String(Math.round(value)) : undefined;
}

/**
 * How each money of the region is written beside a price, longest first: "C$" before "$". Matches "C$", "US$" and "₡" as they stand,
 * and "Q", "L", "Lps" and the codes on their own. Each is read only from the piece of text that priceOf took its price from.
 * Tester: https://regex101.com/?flavor=javascript&flags=i&regex=C%5C%24%7Cc%5B%C3%B3o%5Drdobas%3F%7CNIO
 */
const MONEY: readonly (readonly [string, RegExp])[] = [
  ['NIO', /C\$|c[óo]rdobas?|NIO/i],
  ['USD', /US\$|d[óo]lares|USD/i],
  ['CRC', /₡|colones|CRC/i],
  ['PAB', /B\/\.|balboas|PAB/i],
  ['GTQ', /^Q|quetzales|GTQ/i],
  ['HNL', /^L|lempiras|HNL/i],
  ['MXN', /pesos|MXN/i],
  ['$', /\$/],
];
/** The money of the first price in the text. Undefined when it does not say. */
export function moneyIn(text: string): string | undefined {
  const priced = (PRICE_AFTER_MARK.exec(text) ?? PRICE_AROUND_WORD.exec(text))?.[0];
  return priced ? MONEY.find(([, mark]) => mark.test(priced))?.[0] : undefined;
}
/** The money a listing goes out in: dollars when it was said in dollars, else its town's. A lone "$" is pesos in Mexico and dollars in the rest of the region. */
export function moneyFor(said: string | undefined, local: string | undefined): string {
  if (said === '$') return local === 'MXN' ? local : 'USD';
  return said === 'USD' ? said : local ?? (said || 'USD');
}

/** A number as people write it: "1,500", "1.500", "12.50" and "12,5" all read as what they mean. */
export const amountIn = (raw: string): number => Number.parseFloat(raw.replace(TRAILING_SEPARATOR, '').replace(THOUSANDS_SEPARATOR, '').replace(',', '.'));

/** Capitalises an ordinary first word ("bicicleta" → "Bicicleta"), never a brand's own spelling like "iPhone". */
export function capitalise(text: string): string {
  const [first = '', second = ''] = text;
  const ordinary = first === first.toLowerCase() && second === second.toLowerCase();
  return ordinary ? first.toUpperCase() + text.slice(1) : text;
}
