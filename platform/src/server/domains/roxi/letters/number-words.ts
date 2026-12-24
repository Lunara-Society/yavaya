import type { Locale } from '@/i18n/config';
import type { Currency } from './kinds';

/**
 * An amount in words, as a receipt carries it so that nobody adds a zero:
 * "ocho mil quinientos córdobas con 50/100".
 */
const ES_LOW = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const ES_TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const ES_HUNDREDS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
const EN_LOW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function esUnder1000(n: number): string {
  if (n === 100) return 'cien';
  const [hundreds, rest] = [Math.floor(n / 100), n % 100];
  const low = rest === 0 ? '' : rest < 30 ? ES_LOW[rest]! : `${ES_TENS[Math.floor(rest / 10)]}${rest % 10 ? ` y ${ES_LOW[rest % 10]}` : ''}`;
  return [ES_HUNDREDS[hundreds], low].filter(Boolean).join(' ');
}
/** Before a noun "uno" loses its o: "veintiún mil", "un córdoba". Matches the end of "treinta y uno" and "veintiuno"; rejects "dos". Tester: https://regex101.com/?flavor=javascript&regex=%28veinti%29%3Funo%24 */
const LAST_ONE = /(veinti)?uno$/;
const beforeNoun = (words: string): string => words.replace(LAST_ONE, (_, twenty: string | undefined) => (twenty ? 'veintiún' : 'un'));

function es(n: number): string {
  if (n === 0) return ES_LOW[0]!;
  const [millions, thousands, rest] = [Math.floor(n / 1e6), Math.floor((n % 1e6) / 1e3), n % 1e3];
  return [
    millions === 0 ? '' : millions === 1 ? 'un millón' : `${beforeNoun(esUnder1000(millions))} millones`,
    thousands === 0 ? '' : thousands === 1 ? 'mil' : `${beforeNoun(esUnder1000(thousands))} mil`,
    esUnder1000(rest),
  ].filter(Boolean).join(' ');
}
function enUnder1000(n: number): string {
  const [hundreds, rest] = [Math.floor(n / 100), n % 100];
  const low = rest === 0 ? '' : rest < 20 ? EN_LOW[rest]! : `${EN_TENS[Math.floor(rest / 10)]}${rest % 10 ? `-${EN_LOW[rest % 10]}` : ''}`;
  return [hundreds ? `${EN_LOW[hundreds]} hundred` : '', low].filter(Boolean).join(' ');
}
function en(n: number): string {
  if (n === 0) return EN_LOW[0]!;
  const [millions, thousands, rest] = [Math.floor(n / 1e6), Math.floor((n % 1e6) / 1e3), n % 1e3];
  return [millions ? `${enUnder1000(millions)} million` : '', thousands ? `${enUnder1000(thousands)} thousand` : '', enUnder1000(rest)].filter(Boolean).join(' ');
}

const MONEY: Record<Locale, Record<Currency, readonly [one: string, many: string]>> = {
  es: { NIO: ['córdoba', 'córdobas'], GTQ: ['quetzal', 'quetzales'], HNL: ['lempira', 'lempiras'], CRC: ['colón', 'colones'], USD: ['dólar', 'dólares'], PAB: ['balboa', 'balboas'], MXN: ['peso', 'pesos'], BZD: ['dólar beliceño', 'dólares beliceños'], EUR: ['euro', 'euros'] },
  en: { NIO: ['córdoba', 'córdobas'], GTQ: ['quetzal', 'quetzales'], HNL: ['lempira', 'lempiras'], CRC: ['colón', 'colones'], USD: ['dollar', 'dollars'], PAB: ['balboa', 'balboas'], MXN: ['peso', 'pesos'], BZD: ['Belize dollar', 'Belize dollars'], EUR: ['euro', 'euros'] },
};
export const MOST_MONEY = 999_999_999;

/** `amount`: 8500.5. Null for what a receipt cannot carry. */
export function amountInWords(amount: number, currency: Currency, locale: Locale): string | null {
  const cents = Math.round(amount * 100);
  if (!Number.isFinite(cents) || cents <= 0 || cents > MOST_MONEY * 100) return null;
  const [whole, part] = [Math.floor(cents / 100), String(cents % 100).padStart(2, '0')];
  const [one, many] = MONEY[locale][currency];
  const noun = whole === 1 ? one : many;
  if (locale === 'en') return `${en(whole)} ${noun} and ${part}/100`;
  // "Un millón de córdobas", but "un millón quinientos mil córdobas".
  return `${beforeNoun(es(whole))} ${whole >= 1e6 && whole % 1e6 === 0 ? 'de ' : ''}${noun} con ${part}/100`;
}
