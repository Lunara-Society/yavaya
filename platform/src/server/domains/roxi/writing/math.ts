import type { Locale } from '@/i18n/config';
import { intlLocale } from '@/ui/mercadito/format';
import { read, type Quantity } from './read';
import { table } from './table';

/**
 * "¿Cuánto es 25 por 14?", "el 15 por ciento de 800", "1200 entre 5": the sums of every day, written as they are said. Only
 * when the message is nothing but a sum: with anything else in it, it is a story, and its numbers mean something.
 */
type Sign = '×' | '÷' | '+' | '−';
const SAID: Readonly<Record<string, Sign>> = table({
  por: '×', 'multiplicado por': '×', x: '×', times: '×', de: '×', del: '×', of: '×', entre: '÷', 'dividido entre': '÷', 'dividido por': '÷', dividido: '÷', 'divided by': '÷',
  mas: '+', y: '+', plus: '+', and: '+', menos: '−', minus: '−',
});
const AROUND = new Set('hola roxi cuanto cuantos es son da dan sale el la los un una calcula calculame calcular haceme hazme cuenta suma resta me por favor porfa seria serian igual a what is how much calculate the please dolares cordobas lempiras quetzales colones pesos'.split(' '));

/** The signs on a keyboard, between two numbers. Matches "25*14" and "350 + 80"; rejects the date "5/3/2027" and "2-3 años". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%28%3F%3C%3D%5E%7C%5Cs%7C%5E%5B%5E%5Cp%7BL%7D%5D*%29%28%5Cd%5B%5Cd.%2C%5D*%25%3F%29%5Cs*%28%5B%C3%97*%2B%C3%B7%5D%7C%5Cs%5B-%2F%E2%88%92x%5D%5Cs%29%5Cs*%28%3F%3D%5Cd%29 */
const TYPED = /(\d[\d.,]*%?)\s*([×*+÷]|\s[-/−x]\s)\s*(?=\d)/gu;
const WORDS: Readonly<Record<string, string>> = table({ '×': 'por', '*': 'por', x: 'por', '+': 'mas', '÷': 'entre', '/': 'entre', '-': 'menos', '−': 'menos' });

export function reckon(message: string, locale: Locale): string | null {
  const { pieces, quantities } = read(message.replace(TYPED, (_, number: string, sign: string) => `${number} ${WORDS[sign.trim()] ?? ''} `));
  if (quantities.length < 2 || quantities.length > 8 || quantities.some(({ unit, size, watts }) => unit || size || watts)) return null;
  /** The words from one number to the next, without those that only say "percent" or stand before a number. */
  const words = (from: number, to: number, one?: Quantity): string[] => {
    const list = pieces.slice(from, to).filter((piece) => piece !== '%');
    return (one?.percent && list[0] === 'por' && list[1]?.startsWith('cien') ? list.slice(2) : one?.percent && list[0] === 'percent' ? list.slice(1) : list).filter((piece, i, all) => !(i === all.length - 1 && i > 0 && ['el', 'un', 'the'].includes(piece)));
  };
  const signs: Sign[] = [];
  for (let i = 1; i < quantities.length; i += 1) {
    const sign = SAID[words(quantities[i - 1]!.end, quantities[i]!.at, quantities[i - 1]).join(' ')];
    if (!sign) return null;
    signs.push(sign);
  }
  const outside = [...words(0, quantities[0]!.at), ...words(quantities[quantities.length - 1]!.end, pieces.length, quantities[quantities.length - 1])].filter((piece) => !AROUND.has(piece));
  if (outside.length) return null;
  // "De" is a sum only after a part of something: "15 % de 800", never "2 de 5".
  if (signs.some((_, i) => ['de', 'del', 'of'].includes(pieces[quantities[i + 1]!.at - 1] ?? '') && !quantities[i]!.percent)) return null;

  const part = ({ value, percent }: Quantity) => (percent ? value / 100 : value);
  // First what multiplies and divides, then what adds, as at school. "1500 menos 20 %" takes away a fifth of what there is.
  const terms: Array<{ sign: Sign; value: number; percent: boolean }> = [{ sign: '+', value: part(quantities[0]!), percent: false }];
  for (const [i, sign] of signs.entries()) {
    const next = quantities[i + 1]!;
    const last = terms[terms.length - 1]!;
    if (sign === '×') last.value *= part(next);
    else if (sign === '÷') { if (next.value === 0) return null; last.value /= part(next); }
    else terms.push({ sign, value: part(next), percent: next.percent === true });
  }
  const total = terms.reduce((sum, { sign, value, percent }) => { const what = percent ? sum * value : value; return sign === '−' ? sum - what : sum + what; }, 0);
  if (!Number.isFinite(total) || Math.abs(total) > 1e15) return null;
  const write = (value: number) => new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 2 }).format(value);
  return `${quantities.map((one, i) => `${i ? `${signs[i - 1] === '×' && quantities[i - 1]!.percent ? (locale === 'es' ? 'de' : 'of') : signs[i - 1]} ` : ''}${write(one.value)}${one.percent ? '\u00a0%' : ''}`).join(' ')} = ${write(total)}`;
}
