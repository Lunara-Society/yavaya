import { eq, inArray, not, sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import { holds } from '@/server/db/folded';
import type { ListingCondition } from '@/server/domains/mercadito/rules';
import { moneyFor } from '@/ui/mercadito/ready';
import { fold } from './letters';
import { isEmpty, mainOf, type Group, type Look } from './understand';

/**
 * Whether something is what was looked for: in the database, for a page, and in JavaScript, for one ad that was just published.
 * Both read the same patterns (letters.ts), and tests/integration/search.test.ts asks both the same questions.
 */

/** `all`: it has everything that was asked for. `closest`: it is that thing, and what has the most of the rest goes first (`nearness`). */
export type How = 'all' | 'closest';
export type Fields = {
  title: SQLWrapper;
  /** The rest of what its owner wrote. */
  text: SQLWrapper;
  /** Where it is, by name: "casa Masaya" is a house there, whether or not the ad says so again. */
  place?: SQLWrapper;
  price?: { minor: SQLWrapper; currency: SQLWrapper };
  condition?: SQLWrapper;
};

/** Small letters without accents, as `fold` in letters.ts writes them. */
const [WITH, WITHOUT] = ['ÁÉÍÓÚÜÑáéíóúü', 'aeiouuñaeiouu'];
export const asCompared = (text: SQLWrapper): SQL<string> => sql<string>`lower(translate(${text}, ${WITH}, ${WITHOUT}))`;
const both = ({ title, text }: Fields): SQL => sql`concat_ws(' ', ${title}, ${text})`;
const says = (text: SQLWrapper, pattern: string): SQL<boolean> => sql<boolean>`${asCompared(text)} ~ ${pattern}`;
const either = (some: readonly SQL[]): SQL<boolean> => sql<boolean>`(${sql.join([...some], sql` or `)})`;

/** The condition that nobody marked: then what they wrote counts. */
const UNMARKED: ListingCondition = 'not_applicable';
function has(fields: Fields, group: Group): SQL<boolean> {
  const some: SQL[] = [];
  if (group.conditions && fields.condition) some.push(inArray(fields.condition, [...group.conditions]), sql`(${fields.condition} = ${UNMARKED} and ${says(both(fields), group.own)})`);
  else some.push(says(both(fields), group.any));
  // A thing is not a place: "rosa" may be Santa Rosa, and a "casa" is not.
  if (fields.place && !group.thing) some.push(says(fields.place, group.own));
  return either(some);
}
const isUnwanted = (fields: Fields, group: Group): SQL<boolean> =>
  group.conditions && fields.condition ? either([inArray(fields.condition, [...group.conditions]), sql`(${fields.condition} = ${UNMARKED} and ${says(both(fields), group.own)})`]) : says(both(fields), group.any);

/** The currency that a price was meant in: the one said, or the one of the place that is being looked at. */
const coinOfLook = (look: Look, local: string | undefined): string | undefined => (look.coin === '$' ? moneyFor('$', local ?? '') : look.coin) ?? local;
export const hasPrice = (look: Look): boolean => look.least !== undefined || look.most !== undefined;
const MINOR = 100;

/** What the database is asked for. `local`: the currency of the place, for "hasta 5000". */
export function fits(fields: Fields, look: Look, { how = 'all', local }: { how?: How; local?: string } = {}): SQL<boolean> {
  // Signs, or letters that are not ours: whatever holds them just as they are.
  if (isEmpty(look)) return look.query ? holds([fields.title, fields.text], look.query) : sql<boolean>`true`;
  const conditions: SQL[] = [];
  const main = mainOf(look);
  if (how === 'all') conditions.push(...look.groups.map((group) => has(fields, group)));
  else if (main) conditions.push(has(fields, main));
  conditions.push(...look.without.map((group) => not(isUnwanted(fields, group))));
  if (fields.price && hasPrice(look)) {
    // A price only compares with one in the same currency: 5,000 córdobas are not 5,000 dollars.
    const coin = coinOfLook(look, local);
    if (coin) conditions.push(eq(fields.price.currency, coin));
    if (look.least !== undefined) conditions.push(sql`${fields.price.minor} >= ${Math.round(look.least * MINOR)}`);
    if (look.most !== undefined) conditions.push(sql`${fields.price.minor} <= ${Math.round(look.most * MINOR)}`);
  }
  return conditions.length ? sql<boolean>`(${sql.join(conditions, sql` and `)})` : sql<boolean>`true`;
}
const counted = (fields: Fields, groups: readonly Group[]): SQL<number> => sql<number>`${sql.join(groups.map((group) => sql`(case when ${has(fields, group)} then 1 else 0 end)`), sql` + `)}`;

/** How near it is: what the title says counts more than the text, and the very word more than another name of it. */
export function nearness(fields: Fields, look: Look, how: How = 'all'): SQL<number> {
  if (!look.groups.length) return sql<number>`0`;
  const inTitle = look.groups.map((group) => sql`(case when ${says(fields.title, group.own)} then 2 when ${says(fields.title, group.any)} then 1 else 0 end)`);
  const title = sql.join(inTitle, sql` + `);
  return how === 'all' ? sql<number>`(${title})` : sql<number>`((${counted(fields, look.groups)}) * 10 + ${title})`;
}

/** One thing, as it was written. */
export type One = { title: string; text?: string; place?: string; priceMinor?: number; currency?: string; condition?: string };
const kept = new Map<string, RegExp>();
const pattern = (inside: string): RegExp => { const known = kept.get(inside); if (known) return known; const made = new RegExp(inside); if (kept.size > 2_000) kept.clear(); kept.set(inside, made); return made; };
/** The same as `fits`, for something that is here and not in the database. */
export function isFor(look: Look, one: One, local?: string): boolean {
  const [text, place] = [fold([one.title, one.text ?? ''].join(' ')), fold(one.place ?? '')];
  if (isEmpty(look)) return look.query.split(' ').every((word) => text.includes(fold(word)));
  const marked = (group: Group) => Boolean(group.conditions && one.condition) && (group.conditions!.includes(one.condition as ListingCondition) || (one.condition === UNMARKED && pattern(group.own).test(text)));
  const there = (group: Group) => (group.conditions && one.condition ? marked(group) : pattern(group.any).test(text));
  if (!look.groups.every((group) => there(group) || (!group.thing && place !== '' && pattern(group.own).test(place)))) return false;
  if (look.without.some(there)) return false;
  if (one.priceMinor === undefined || !hasPrice(look)) return true;
  const coin = coinOfLook(look, local);
  return (!coin || coin === one.currency) && one.priceMinor >= (look.least ?? 0) * MINOR && one.priceMinor <= (look.most ?? Infinity) * MINOR;
}
