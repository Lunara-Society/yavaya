/**
 * What Roxi never keeps, whoever asks (docs/roxi/MEMORY.md): secrets that
 * would open something, document numbers, and violence at home — a phone is
 * often shared, and the person causing it may be the one who reads the page.
 *
 * Her instructions say the same. This is the wall behind them: a model can be
 * talked round, a pattern cannot. It looks for the plain cases and will miss
 * clever ones; it is never the only protection (the text is sealed at rest
 * either way).
 */

export type NeverKept = 'secret' | 'document' | 'danger';

/** People write "diabética", "diabetica" and "DIABÉTICA": every pattern below reads the text without its accents (ñ becomes n). */
const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '');

/**
 * A run of 13 to 19 digits, spaced or dashed as printed on a card. Matches "4111 1111 1111 1111"; never matches
 * the phone "8888 7777". Try it: https://regex101.com/?regex=%5Cd(%3F%3A%5B%20-%5D%3F%5Cd)%7B12%2C18%7D&flags=g
 */
const LONG_NUMBER = /\d(?:[ -]?\d){12,18}/g;

/**
 * A password said with its value. Matches "mi contrasena es gato"; never matches "cambiar la contrasena".
 * Try it: https://regex101.com/?regex=(%3F%3Acontrasena%7Cpassword)(%3F%3A%5Cs%2B%5Cp%7BL%7D%2B)%7B0%2C4%7D%5Cs*(%3F%3A%3A%7C%3D%7C%5Cbes%5Cb%7C%5Cbis%5Cb)%5Cs*%5CS&flags=iu
 */
const PASSWORD = /(?:contrasena|password)(?:\s+\p{L}+){0,4}\s*(?::|=|\bes\b|\bis\b)\s*\S/iu;

/**
 * A PIN or key followed by digits. Matches "el pin de la tarjeta es 4821" and "clave del wifi: gato2024"; never
 * matches "la clave es tener paciencia". Try it: https://regex101.com/?regex=%5Cb(%3F%3Apin%7Cclave%7Ccvv%7Ccvc%7Cnip)%5Cb%5B%5E.%5Cd%5D%7B0%2C40%7D%5Cd%7B3%2C%7D&flags=iu
 */
const CODE = /\b(?:pin|clave|cvv|cvc|nip)\b[^.\d]{0,40}\d{3,}/iu;

/**
 * Identity documents by their printed shape: Nicaragua 001-010190-0001A, Honduras 0801-1990-12345, El Salvador
 * 01234567-8. Never matches the date "2026-12-24". Try it:
 * https://regex101.com/?regex=%5Cb(%3F%3A%5Cd%7B3%7D-%3F%5Cd%7B6%7D-%3F%5Cd%7B4%7D%5Ba-z%5D%7C%5Cd%7B4%7D-%5Cd%7B4%7D-%5Cd%7B5%7D%7C%5Cd%7B8%7D-%5Cd)%5Cb&flags=i
 */
const DOCUMENT_SHAPE = /\b(?:\d{3}-?\d{6}-?\d{4}[a-z]|\d{4}-\d{4}-\d{5}|\d{8}-\d)\b/i;

/**
 * A document named together with its number. Matches "mi pasaporte es C01234567"; never matches "renovar el pasaporte
 * el 3 de mayo". Try it: https://regex101.com/?regex=%5Cb(%3F%3Acedula%7Cpasaporte%7Cpassport%7Cdui%7Cdpi%7Ccurp)%5Cb%5B%5E.%5Cd%5D%7B0%2C30%7D%5Cd%5B%5Cd%20-%5D%7B5%2C%7D&flags=iu
 */
const DOCUMENT_NAMED = /\b(?:cedula|pasaporte|passport|dui|dpi|curp)\b[^.\d]{0,30}\d[\d -]{5,}/iu;

/**
 * Someone hurting the person speaking or their children. Matches "mi esposo me golpea" and "nos amenaza"; never
 * matches "me pega el sol" or "golpea la pelota". Try it:
 * https://regex101.com/?regex=%5Cb(%3F%3Ame%7Cnos)%5Cs%2B(%3F%3Agolpe(%3F%3Aa%7Co%7Caba)%7Cmaltrat(%3F%3Aa%7Co%7Caba)%7Camenaz(%3F%3Aa%7Co%7Caba)%7Cviol(%3F%3Aa%7Co%7Caba)%7Cabus(%3F%3Aa%7Co%7Caba)%7Cquiere%5Cs%2Bmatar)&flags=iu
 */
const DANGER = /(?:^|[^\p{L}])(?:me|nos)\s+(?:ha\s+)?(?:golpe(?:a|o|aba|ado)|maltrat(?:a|o|aba|ado)|amenaz(?:a|o|aba|ado)|viol(?:a|o|aba|ado)|abus(?:a|o|aba|ado)|quiere\s+matar)(?![\p{L}])/iu;

/** The same in English. Matches "he hits me"; never matches "it hits me that". */
const DANGER_EN = /\b(?:he|she|they|husband|wife|partner|boyfriend|girlfriend|father|mother)\s+(?:hits?|beats?|threatens?|rapes?|abuses?)\s+(?:me|us)\b/i;

/** The check digit every payment card carries: a phone or an order number of the same length almost never passes. */
function isCard(digits: string): boolean {
  let sum = 0;
  for (let index = 0; index < digits.length; index += 1) {
    const digit = Number(digits[digits.length - 1 - index]);
    const doubled = digit * 2;
    sum += index % 2 === 0 ? digit : doubled > 9 ? doubled - 9 : doubled;
  }
  return sum % 10 === 0 && !/^0+$/.test(digits);
}

/** Why this text is never kept, or null when it may be. */
export function neverKept(written: string): NeverKept | null {
  const text = plain(written);
  if (DANGER.test(text) || DANGER_EN.test(text)) return 'danger';
  if (PASSWORD.test(text) || CODE.test(text)) return 'secret';
  for (const [found] of text.matchAll(LONG_NUMBER)) if (isCard(found.replace(/\D/g, ''))) return 'secret';
  if (DOCUMENT_SHAPE.test(text) || DOCUMENT_NAMED.test(text)) return 'document';
  return null;
}

/** What a thing to remember is about. Three of them need their own permission and stay private. */
export const TOPICS = ['me', 'family', 'work', 'likes', 'plans', 'health', 'money', 'faith'] as const;
export type Topic = (typeof TOPICS)[number];
export const SENSITIVE_TOPICS: readonly Topic[] = ['health', 'money', 'faith'];

/**
 * Words that make a fact sensitive when nobody said what it is about. Matches "soy diabetica", "le debo al banco" and
 * "voy a misa los domingos"; never matches "vendo nacatamales los domingos". Each opens at the start of a word.
 */
const SENSITIVE_WORDS: ReadonlyArray<[Topic, RegExp]> = [
  ['health', /(?:^|[^\p{L}])(?:diabet|presion alta|hipertens|cancer|vih\b|epilep|asma|alergi|embaraz|depresi|ansiedad|enferm(?!er)|operaci|operar|medicament|medicina|pastilla|insulina|tratamiento|discapac|pregnan|allerg|illness|asthma|depress)/iu],
  ['money', /(?:^|[^\p{L}])(?:le\s+debo|debo\s+(?:al?\s|\d)|deuda|prestamo|salario|sueldo|gano\s+\S*\d|cuenta de banco|hipoteca|embargo|quiebra|i owe|debt|salary|loan|mortgage)/iu],
  ['faith', /(?:^|[^\p{L}])(?:catolic|evangelic|testigo de jehova|mormon|adventist|bautista|musulm|judi[oa]\b|ateo|atea|misa\b|voy al culto|mi iglesia|catholic|church|muslim|jewish|atheist)/iu],
];

/** The topic a fact belongs to: the one given, or the sensitive one its own words show. */
export function topicOf(text: string, given: unknown): Topic | undefined {
  const named = (TOPICS as readonly unknown[]).includes(given) ? (given as Topic) : undefined;
  if (named && SENSITIVE_TOPICS.includes(named)) return named;
  const words = plain(text);
  return SENSITIVE_WORDS.find(([, pattern]) => pattern.test(words))?.[0] ?? named;
}
