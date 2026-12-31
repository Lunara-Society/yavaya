import { plain } from '../guides/listen';
import { firstOf, words } from './text';

/**
 * "Quiero comprar un quintal de frijoles entre 10, cuesta 2600", "busco con quién compartir un saco de arroz", "¿alguien
 * quiere comprar juntos?" (docs/TOGETHER.md). She prepares it and they look for their neighbours on its page.
 */
export type TogetherSaid = { how: 'look' } | { how: 'put'; title: string; total?: string; parts?: number };

const TOGETHER = ['compremos juntos', 'compramos juntos', 'comprar juntos', 'comprar juntas', 'compra junta', 'compras juntas', 'compras entre vecinos', 'comprar entre vecinos', 'comprar con mis vecinos', 'comprar con los vecinos', 'comprar en grupo', 'compra en grupo', 'compras en grupo', 'compra comunitaria', 'compras comunitarias', 'buy together', 'buying together', 'group buy', 'group buying'];
/** Between how many: "entre varios", "entre 10", "a medias". */
const BETWEEN = ['entre varios', 'entre varias', 'entre vecinos', 'entre todos', 'entre todas', 'entre amigos', 'entre amigas', 'entre nosotros', 'a medias', 'a medio con', 'between several', 'between neighbours', 'between neighbors'];
const WANTS = ['quiero comprar', 'queremos comprar', 'vamos a comprar', 'compremos', 'comprar', 'compramos', 'compro', 'compartir', 'compartimos', 'repartir', 'partir', 'repartirnos', 'buy', 'share', 'split'];
const WITH = ['con quien comprar', 'con quien compartir', 'con quien partir', 'con quien repartir', 'quien se apunta', 'quien quiere comprar', 'quien quiere compartir', 'alguien que quiera compartir', 'alguien que quiera comprar', 'vecinos para comprar', 'vecinos para compartir', 'gente para comprar', 'someone to share', 'somebody to share', 'who wants to share'];
/** What is bought whole and shared out. Without one of these, "entre varios" may be a present or a taxi. */
const WHOLE = ['quintal', 'quintales', 'saco', 'sacos', 'costal', 'costales', 'arroba', 'arrobas', 'caja', 'cajas', 'cajilla', 'cajillas', 'bulto', 'bultos', 'fardo', 'fardos', 'docena', 'docenas', 'galon', 'galones', 'bidon', 'barril', 'cerdo', 'chancho', 'res', 'libras', 'kilos', 'litros', 'sack', 'sacks', 'bag', 'box', 'crate'];
/** A sum of what was already spent, an ad and a debt are of somebody else. */
const NOT_IT = ['pagamos', 'gastamos', 'cuanto le toca', 'cuanto nos toca', 'cuanto pone', 'dividir', 'cuanto cada', 'vendo', 'vendemos', 'me deben', 'le debo', 'recordame', 'recuerdame', 'apunta que', 'apuntame', 'anota', 'compre', 'compramos ayer', 'carta', 'cuanto cuesta', 'a cuanto'];
const COSTS = new Set(['cuesta', 'cuestan', 'vale', 'valen', 'sale', 'salen', 'esta', 'por', 'a', 'de', 'en', 'son', 'c', '$', 'q', 'l', 'costs', 'for', 'at', 'is']);
const LONGEST = 70;
const NUMBERS: Readonly<Record<string, number>> = { dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, quince: 15, veinte: 20, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10 };
const numberOf = (word: string | undefined): number | null => { if (!word) return null; const value = NUMBERS[word] ?? Number(word.replaceAll(',', '')); return Number.isFinite(value) && value > 0 ? value : null; };

export function togetherIn(text: string): TogetherSaid | null {
  const raw = words(text);
  const said = raw.map((word) => plain(word));
  const has = (phrases: readonly string[]) => firstOf(said, phrases) !== null;
  if (has(NOT_IT)) return null;
  // "Entre 10", "entre cinco vecinos", "somos 4".
  const at = said.findIndex((word, i) => ['entre', 'between', 'somos'].includes(word) && numberOf(said[i + 1]) !== null);
  const parts = at >= 0 ? numberOf(said[at + 1])! : undefined;
  const whole = said.findIndex((word) => WHOLE.includes(word));
  const [wish, company] = [firstOf(said, WANTS), firstOf(said, WITH)];
  const several = at >= 0 || has(BETWEEN) || company !== null || has(TOGETHER);
  if (!several) return null;
  if (whole < 0 || !(wish || company)) return has(TOGETHER) ? { how: 'look' } : null;

  // "Un quintal de frijoles rojos" goes from its number to the first word that begins something else.
  const from = whole > 0 && (numberOf(said[whole - 1]) !== null || ['un', 'una', 'medio', 'media', 'a', 'one'].includes(said[whole - 1]!)) ? whole - 1 : whole;
  let end = whole + 1;
  while (end < said.length && !['entre', 'between', 'cuesta', 'cuestan', 'vale', 'valen', 'sale', 'salen', 'que', 'con', 'para', 'por', 'y', 'a', 'esta', 'costs', 'for', 'at', 'with', 'hoy', 'manana', 'quien', 'somos'].includes(said[end]!) && numberOf(said[end]) === null) end += 1;
  while (end > whole + 1 && ['de', 'del', 'of', 'el', 'la'].includes(said[end - 1]!)) end -= 1;
  const title = raw.slice(from, end).join(' ').slice(0, LONGEST);
  const total = said.findIndex((word, i) => i !== at + 1 && !(i >= from && i < end) && /^\d/.test(word) && (numberOf(word) ?? 0) > 0 && COSTS.has(said[i - 1] ?? ''));
  return { how: 'put', title: title[0]!.toLocaleUpperCase('es') + title.slice(1), ...(total >= 0 ? { total: String(numberOf(said[total])) } : {}), ...(parts && Number.isInteger(parts) ? { parts } : {}) };
}
