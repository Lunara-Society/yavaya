import type { Reply } from '@/server/domains/roxi/writing/reply';

/**
 * Her answers out loud, for whoever reads little or has their hands busy. It is the voice of the telephone, which costs
 * nothing and needs no company, and not Roxi's: the page says so. What is read is the answer and not the screen: amounts
 * as they are said, telephones one figure at a time, and no addresses.
 */

/** "C$1,800" → "1800 córdobas": the sign or the code of a money, and the amount after it. */
const MONEY: ReadonlyArray<readonly [RegExp, es: string, en: string]> = [
  // Matches "C$1,800.50" and "NIO 300"; rejects "$20". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%3F%3AC%5C%24%7C%5CbNIO%29%5Cs%3F%28-%3F%5B%5Cd.%2C%5D*%5Cd%29
  [/(?:C\$|\bNIO)\s?(-?[\d.,]*\d)/g, 'córdobas', 'córdobas'],
  // Matches "Q 1,800" and "GTQ 50"; rejects "IQ 100". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cb%28%3F%3AQ%7CGTQ%29%5Cs%3F%28-%3F%5B%5Cd.%2C%5D*%5Cd%29
  [/\b(?:Q|GTQ)\s?(-?[\d.,]*\d)/g, 'quetzales', 'quetzales'],
  // Matches "L 1,800" and "HNL 50"; rejects "XL 40". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cb%28%3F%3AL%7CHNL%29%5Cs%3F%28-%3F%5B%5Cd.%2C%5D*%5Cd%29
  [/\b(?:L|HNL)\s?(-?[\d.,]*\d)/g, 'lempiras', 'lempiras'],
  // Matches "₡1,800" and "CRC 500"; rejects "1,800". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%3F%3A%E2%82%A1%7C%5CbCRC%29%5Cs%3F%28-%3F%5B%5Cd.%2C%5D*%5Cd%29
  [/(?:₡|\bCRC)\s?(-?[\d.,]*\d)/g, 'colones', 'colones'],
  // Matches "MXN 200" and "MX$200"; rejects "$200". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CbMX(%3F%3AN%7C%5C%24)%5Cs%3F(-%3F%5B%5Cd.%2C%5D*%5Cd)
  [/\bMX(?:N|\$)\s?(-?[\d.,]*\d)/g, 'pesos', 'pesos'],
  // Matches "BZ$ 20" and "BZD 20"; rejects "$20". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CbBZ(%3F%3AD%7C%5C%24)%5Cs%3F(-%3F%5B%5Cd.%2C%5D*%5Cd)
  [/\bBZ(?:D|\$)\s?(-?[\d.,]*\d)/g, 'dólares de Belice', 'Belize dollars'],
  // Matches "B/. 40" and "PAB 40"; rejects "B 40". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=(%3F%3AB%5C%2F%5C.%7C%5CbPAB)%5Cs%3F(-%3F%5B%5Cd.%2C%5D*%5Cd)
  [/(?:B\/\.|\bPAB)\s?(-?[\d.,]*\d)/g, 'balboas', 'balboas'],
  // Matches "$20", "US$20" and "USD 20"; "C$20", "MX$20" and "BZ$20" are gone by now. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%3F%3A%28%3F%3AUS%29%3F%5C%24%7C%5CbUSD%29%5Cs%3F%28-%3F%5B%5Cd.%2C%5D*%5Cd%29
  [/(?:(?:US)?\$|\bUSD)\s?(-?[\d.,]*\d)/g, 'dólares', 'dollars'],
];
/** The comma of the thousands, which some voices read as a decimal. Matches the "," of "1,800"; rejects the one of "5, 200". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%3F%3C%3D%5Cd%29%2C%28%3F%3D%5Cd%7B3%7D%5Cb%29 */
const THOUSANDS = /(?<=\d),(?=\d{3}\b)/g;
/** Signs that would be read by their name. Matches "«" and "*"; rejects letters. Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5B%C2%AB%C2%BB*_%E2%80%9C%E2%80%9D%23%5D */
const SIGNS = /[«»*_“”#]/gu;
/** An address. Matches "https://yavaya.lat/x"; rejects "yavaya". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=https%3F%3A%5C%2F%5C%2F%5CS%2B */
const ADDRESS = /https?:\/\/\S+/g;
/** What is not a digit. Matches "-" in "2222-2115"; rejects "2". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CD */
const NOT_DIGITS = /\D/g;
/** A sentence ends here. Matches the "." of "Hola. Soy"; rejects the one of "1250.50". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%3F%3C%3D%5B.%21%3F%3A%5D%29%5Cs%2B */
const SENTENCES = /(?<=[.!?:])\s+/g;

export type Speech = { locale: string; /** In Mexico "$" is pesos. */ country?: string };
const figures = (number: string): string => number.replace(NOT_DIGITS, '').split('').join(' ');
export function sayable(text: string, { locale, country }: Speech): string {
  const spoken = MONEY.reduce((said, [sign, es, en]) => said.replace(sign, (_, amount: string) => `${amount} ${country === 'mx' && es === 'dólares' ? 'pesos' : locale === 'es' ? es : en}`), text.replace(ADDRESS, ''));
  return spoken.replace(THOUSANDS, '').replace(SIGNS, '').replace(/\u00a0/g, ' ').trim();
}

/** Some voices go quiet in the middle of a long text: each piece is said by itself. */
const LONGEST = 180;
const FOUND_READ = 3;
const ended = (text: string): string => (text && !'.!?:'.includes(text[text.length - 1]!) ? `${text}.` : text);

/** An answer as somebody would say it, in short pieces. */
export function toSay(reply: Reply, speech: Speech): string[] {
  const { lines, sum, guide, facts, factsFirst, found, ad, rows, small, phones, everywhere, chips } = reply;
  const or = speech.locale === 'es' ? ' o ' : ' or ';
  const steps = guide ? [guide.title, ...guide.steps.map((step, i) => `${i + 1}. ${step}`)] : [];
  const known = (facts ?? []).flatMap((block) => [block.title, ...(block.prices ?? []).map((price) => `${price.label}: ${price.amount}`), ...block.lines, ...(block.phones ?? []).map((phone) => `${phone.label}: ${figures(phone.number)}`)]);
  // The question goes last, whatever its place on the screen.
  const asks = chips.length > 0 || lines[lines.length - 1]?.endsWith('?');
  const said = [
    // The dash of a point is for the eyes.
    ...(reply.thought ? lines.map((line) => (line.startsWith('- ') ? line.slice(2) : line)) : lines),
    ...(phones ?? []).map((phone) => `${phone.label}: ${figures(phone.number)}`),
    ...(everywhere ?? []),
    ...(sum ? [sum.answer.headline, ...sum.answer.details, ...sum.answer.lines.map((line) => `${line.label}: ${line.amount}`), ...sum.after] : []),
    ...(factsFirst ? [...known, ...steps] : [...steps, ...known]),
    ...(ad ? [ad.title, ad.price, ad.text] : []),
    ...(reply.made?.split('\n').filter(Boolean) ?? []),
    ...(rows ?? []).map((row) => `${row.label}: ${row.amount}`),
    ...(small ? [small] : []),
    ...(found ?? []).slice(0, FOUND_READ).map((item) => `${item.title}, ${item.detail.split(' · ').join(', ')}`),
    ...(reply.asks ? [reply.asks] : []),
    ...(asks && chips.length ? [chips.length > 1 ? `${chips.slice(0, -1).join(', ')}${or}${chips[chips.length - 1]}` : chips[0]!] : []),
  ];
  return said.map((line) => ended(sayable(line, speech))).filter(Boolean).flatMap((line) => {
    if (line.length <= LONGEST) return [line];
    return line.split(SENTENCES).reduce<string[]>((pieces, sentence) => {
      const last = pieces[pieces.length - 1];
      return last && last.length + sentence.length < LONGEST ? [...pieces.slice(0, -1), `${last} ${sentence}`] : [...pieces, sentence];
    }, []);
  });
}

const canSpeak = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
/** The Spanish of here first, and any Spanish before none. */
const NEAREST: Readonly<Record<string, readonly string[]>> = { es: ['es-MX', 'es-US', 'es-419', 'es-CO', 'es'], en: ['en-US', 'en'] };
const asTag = (lang: string): string => lang.replace('_', '-');
function voiceFor(locale: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  for (const tag of NEAREST[locale] ?? [locale]) { const voice = voices.find(({ lang }) => asTag(lang).startsWith(tag)); if (voice) return voice; }
  return null;
}
/** Calls back when it is known whether this telephone has a voice for the language: they arrive a moment after the page. */
export function whenVoices(locale: string, tell: (has: boolean) => void): () => void {
  if (!canSpeak()) { tell(false); return () => {}; }
  const look = () => tell(voiceFor(locale) !== null);
  look();
  window.speechSynthesis.addEventListener?.('voiceschanged', look);
  return () => window.speechSynthesis.removeEventListener?.('voiceschanged', look);
}
/** A telephone only lets a page speak after a touch: said while the finger is still on the button. */
export function wake(): void {
  if (!canSpeak()) return;
  const nothing = new SpeechSynthesisUtterance(' ');
  nothing.volume = 0;
  window.speechSynthesis.speak(nothing);
}
export const hush = (): void => { if (canSpeak()) window.speechSynthesis.cancel(); };

/** Chrome forgets an utterance that nobody holds, and never says that it finished. */
let held: SpeechSynthesisUtterance[] = [];
/** `piece`: which one she begins; `word`: each word as she says it, where the voice tells. */
export function speak(pieces: readonly string[], locale: string, done: () => void, told: { piece?: (at: number) => void; word?: () => void } = {}): void {
  hush();
  if (!canSpeak() || !pieces.length) { done(); return; }
  const voice = voiceFor(locale);
  let over = false;
  const finish = () => { if (!over) { over = true; done(); } };
  held = pieces.map((piece, i) => {
    const said = new SpeechSynthesisUtterance(piece);
    if (voice) said.voice = voice;
    said.lang = voice?.lang ?? NEAREST[locale]?.[0] ?? locale;
    said.onstart = () => told.piece?.(i);
    said.onboundary = () => told.word?.();
    if (i === pieces.length - 1) said.onend = finish;
    said.onerror = finish;
    return said;
  });
  held.forEach((said) => window.speechSynthesis.speak(said));
}
