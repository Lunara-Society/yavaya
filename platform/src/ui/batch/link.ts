import { BATCH_RULES, isBatchUnit } from '@/config/batch';
import { sameKind, type Amount, type Batch, type Part } from './sum';

/**
 * What somebody makes, in the address of its page (docs/BATCH.md): Roxi opens it already filled in, and they send it to whoever is going
 * to buy. It goes after the "#", which a browser never sends. Names have only letters: no telephone and no address travels on our page.
 */
export const BATCH_PAGE = '/alcanza';

/** What is no letter and no space. Matches "8", "." and "@"; rejects "ñ" and " ". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5B%5E%5Cp%7BL%7D%5Cp%7BM%7D+%5D%2B */
const NOT_LETTERS = /[^\p{L}\p{M} ]+/gu;
/** Several spaces. Matches "  "; rejects "a". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cs%2B */
const SPACES = /\s+/g;
export const cleanName = (value: string): string => value.replace(NOT_LETTERS, ' ').replace(SPACES, ' ').trim().slice(0, BATCH_RULES.name).trim();
/** A number with its decimals. Matches "10", "2.5" and ".5"; rejects "1.2.3" and "-1". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%3F%3A%5Cd%7B1%2C6%7D%28%3F%3A%5C.%5Cd%7B0%2C3%7D%29%3F%7C%5C.%5Cd%7B1%2C3%7D%29%24 */
const NUMBER = /^(?:\d{1,6}(?:\.\d{0,3})?|\.\d{1,3})$/;
/** A fraction, as kitchens say them. Matches "1/2" and "1 1/2"; rejects "1/0". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%3F%3A%28%5Cd%7B1%2C4%7D%29%5Cs%2B%29%3F%28%5Cd%7B1%2C2%7D%29%5C%2F%28%5B1-9%5D%5Cd%3F%29%24 */
const FRACTION = /^(?:(\d{1,4})\s+)?(\d{1,2})\/([1-9]\d?)$/;
/** What is written in a box; NaN when it is no amount. */
export function numberOf(text: string): number {
  const said = text.trim().replace(',', '.');
  const parts = FRACTION.exec(said);
  const value = parts ? Number(parts[1] ?? 0) + Number(parts[2]) / Number(parts[3]) : NUMBER.test(said) ? Number(said) : Number.NaN;
  return value > 0 && value <= BATCH_RULES.most ? value : Number.NaN;
}
/** To the thousandth, and no more figures than it needs. */
const figures = (value: number): string => String(Math.round(value * 1_000) / 1_000);
const write = ({ value, unit }: Amount): string => `${figures(value)}${unit}`;
/** "2.5lb". Rejects "lb" and "2.5 lb". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%5B%5Cd.%5D%7B1%2C10%7D%29%28%5Ba-z%5D%7B1%2C6%7D%29%24 */
const WRITTEN = /^([\d.]{1,10})([a-z]{1,6})$/;
function readAmount(text: string | undefined): Amount | null {
  const parts = WRITTEN.exec(text ?? '');
  const value = parts ? numberOf(parts[1]!) : Number.NaN;
  return parts && isBatchUnit(parts[2]) && !Number.isNaN(value) ? { value, unit: parts[2] } : null;
}

export const batchAt = ({ what, makes, want, parts }: Batch): string => {
  const said = new URLSearchParams({ ...(cleanName(what) ? { que: cleanName(what) } : {}), da: figures(makes), ...(want ? { para: figures(want) } : {}) });
  for (const { name, use, have } of parts) said.append('lleva', [cleanName(name), write(use), ...(have ? [write(have)] : [])].join('*'));
  return `${BATCH_PAGE}#${said}`;
};
export function readBatch(hash: string): Batch | null {
  const said = new URLSearchParams(hash.replace('#', ''));
  const [makes, want] = [numberOf(said.get('da') ?? ''), numberOf(said.get('para') ?? '')];
  const parts = said.getAll('lleva').slice(0, BATCH_RULES.parts).flatMap((one): Part[] => {
    const [name = '', used, had] = one.split('*');
    const [use, have] = [readAmount(used), readAmount(had)];
    return use ? [{ name: cleanName(name), use, ...(have && sameKind(use.unit, have.unit) ? { have } : {}) }] : [];
  });
  return Number.isNaN(makes) || !parts.length ? null : { what: cleanName(said.get('que') ?? ''), makes, parts, ...(Number.isNaN(want) ? {} : { want: Math.ceil(want) }) };
}
