import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';

/** Most people write "colchon" and "telefono" on a phone. Both sides of a search are compared without accents and in small letters. */
const [ACCENTED, BARE] = ['áéíóúüñ', 'aeiouun'];
/** Matches "ó" in "colchón"; rejects "o". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5B%C3%A1%C3%A9%C3%AD%C3%B3%C3%BA%C3%BC%C3%B1%5D */
const WITH_ACCENT = /[áéíóúüñ]/gu;
const strip = (text: string): string => text.normalize('NFC').toLowerCase().replace(WITH_ACCENT, (letter) => BARE[ACCENTED.indexOf(letter)]!);
/** The three signs that LIKE reads as its own. Matches "%" in "50%"; rejects "50". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5C%5C%25_%5D */
const SIGNS = /[\\%_]/g;

/** A text as it is compared: small letters, no accents. */
export const folded = (text: SQLWrapper): SQL<string> => sql<string>`translate(lower(${text}), ${ACCENTED}, ${BARE})`;
/** More words than this say how, not what. */
const MOST_WORDS = 6;
/** Every one of these words is somewhere in the columns, in any order and whoever put the accents: "casa alquiler" is in "Casa en alquiler". */
export const holds = (columns: readonly SQLWrapper[], words: string): SQL<boolean> => {
  const text = folded(sql`concat_ws(' ', ${sql.join([...columns], sql`, `)})`);
  const each = strip(words).split(' ').filter(Boolean).slice(0, MOST_WORDS).map((word) => sql`${text} like ${`%${word.replace(SIGNS, (sign) => `\\${sign}`)}%`}`);
  return each.length ? sql<boolean>`(${sql.join(each, sql` and `)})` : sql<boolean>`true`;
};
/** The same, for words that a row of the database holds: somebody's saved search. */
export const holdsSaved = (columns: readonly SQLWrapper[], saved: SQLWrapper): SQL<boolean> => sql<boolean>`not exists (select 1 from unnest((string_to_array(btrim(${folded(saved)}), ' '))[1:${sql.raw(String(MOST_WORDS))}]) as asked(word) where asked.word <> '' and position(asked.word in ${folded(sql`concat_ws(' ', ${sql.join([...columns], sql`, `)})`)}) = 0)`;
