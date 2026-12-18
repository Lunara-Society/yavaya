/**
 * La libreta del fiado in the app: what the server's replies mean
 * (platform api/mobile/v1/fiado), and the reminder the member sends.
 *
 * Every amount and total comes from the server, already summed and written
 * as money; the app only reads them. The reminder is a WhatsApp link with the
 * words filled in: WhatsApp opens, and the member reads it and presses send
 * themselves, or does not.
 */

export type Balance = { currency: string; amount: number; label: string };

export type Person = { id: string; name: string; phone: string | null; balances: Balance[]; lastDay: string | null };

export type Line = { id: string; kind: 'owed_to_me' | 'paid_to_me'; label: string; day: string; note: string; voided: boolean };

export type Book = { people: Person[]; owed: Balance[]; currency: string | null };

export type Page = { person: Person; lines: Line[] } | null;

const isText = (value: unknown): value is string => typeof value === 'string';

function readBalances(value: unknown): Balance[] {
  return Array.isArray(value)
    ? value.filter((item): item is Balance => Boolean(item) && isText(item.currency) && typeof item.amount === 'number' && isText(item.label))
    : [];
}

function readPerson(value: unknown): Person | null {
  const item = (value ?? {}) as Partial<Record<keyof Person, unknown>>;
  if (!isText(item.id) || !isText(item.name)) return null;
  return { id: item.id, name: item.name, phone: isText(item.phone) ? item.phone : null, balances: readBalances(item.balances), lastDay: isText(item.lastDay) ? item.lastDay : null };
}

/** The whole book. Anything malformed reads as an empty book rather than a wrong one. */
export function readBook(body: unknown): Book {
  const value = (body ?? {}) as { people?: unknown; owed?: unknown; currency?: unknown };
  const people = Array.isArray(value.people) ? value.people.map(readPerson).filter((person): person is Person => person !== null) : [];
  return { people, owed: readBalances(value.owed), currency: isText(value.currency) ? value.currency : null };
}

/** One person's page, or null when the reply is not one. */
export function readPage(body: unknown): Page {
  const value = (body ?? {}) as { person?: unknown; lines?: unknown };
  const person = readPerson(value.person);
  if (!person) return null;
  const lines = Array.isArray(value.lines)
    ? (value.lines as Partial<Line>[])
        .filter((line) => isText(line.id) && isText(line.label) && isText(line.day) && (line.kind === 'owed_to_me' || line.kind === 'paid_to_me'))
        .map((line) => ({ id: line.id!, kind: line.kind!, label: line.label!, day: line.day!, note: isText(line.note) ? line.note : '', voided: line.voided === true }))
    : [];
  return { person, lines };
}

/** What they still owe, as money; empty when they owe nothing. */
export function owing(person: Person): Balance[] {
  return person.balances.filter((balance) => balance.amount > 0);
}

/**
 * The reminder as a WhatsApp link to the person's own number, the words
 * already written. Null without a phone or without a debt: there is nothing
 * to remind them of.
 */
export function reminderLink(person: Person, words: (name: string, amount: string) => string): string | null {
  const debts = owing(person);
  if (!person.phone || debts.length === 0) return null;
  const amount = debts.map((balance) => balance.label).join(' + ');
  return `https://wa.me/${person.phone}?text=${encodeURIComponent(words(person.name, amount))}`;
}
