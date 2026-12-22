import 'server-only';
import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { locations, roxiBusinessEntries, roxiFiadoPeople, userProfiles } from '@/server/db/schema';
import { serverEnv } from '@/config/env';
import { DomainError, errors } from '@/server/errors';
import { seal, unsealAny, usableKey } from '@/server/security/sealed-text';
import { recordEntry, voidEntry } from './business';
import { memberClock } from './world';

/**
 * "La libreta del fiado" (docs/roxi/ROADMAP.md, item 3): who buys on credit
 * at a member's shop, what they owe, and a kind reminder the member sends.
 *
 * A debt is an `owed_to_me` entry in the business ledger and a payment a
 * `paid_to_me` one, pointing at a person here, so the business summary's
 * "owed to me" and this book are the same numbers. What each person owes is
 * summed by the database in whole cents, per currency. Names and phones are
 * the member's notes about someone else: sealed, read only by the member.
 *
 * Nothing here sends anything. The app builds the reminder and the member
 * presses send in their own WhatsApp.
 */

const PURPOSE = 'roxi.fiado';
const NAME_MAX = 60;
/** Far more than a pulpería's regulars; a guard against a script filling the table, not a business rule. */
const PEOPLE_MAX = 500;
/** A person's history as the book shows it: the newest entries. */
const ENTRIES_SHOWN = 100;
/** The shortest and longest phone numbers in the world, country code included (E.164 allows 15 digits). */
const PHONE_MIN_DIGITS = 8;
const PHONE_MAX_DIGITS = 15;
/** Up to this many digits a number typed without "+" is a local number and gets the member's country prefix. */
const LOCAL_MAX_DIGITS = 10;
const CENTS = 100;

/**
 * A person or entry id: a UUID in its usual 8-4-4-4-12 hex form, any case. Matches
 * "0f8fad5b-d9cb-469f-a165-70867728950e"; rejects "0f8fad5b" and "../admin".
 * Try it: https://regex101.com/?regex=%5E%5B0-9a-f%5D%7B8%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B12%7D%24&flags=i
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Anything that is not a digit, to keep only the digits of a phone number. Matches the "+",
 * spaces and dashes in "+505 8888-7777"; never matches "5".
 * Try it: https://regex101.com/?regex=%5CD&flags=g
 */
const NOT_DIGIT = /\D/g;

/**
 * Control characters, which have no place in a name. Matches a tab or a newline; never matches
 * "Doña Rosa". Try it: https://regex101.com/?regex=%5B%5Cu0000-%5Cu001f%5Cu007f%5D%2B&flags=g
 */
const CONTROL = /[\u0000-\u001f\u007f]+/g;

/**
 * Runs of whitespace, folded to one space. Matches the gap in "Don   Julio"; never matches
 * "Julio". Try it: https://regex101.com/?regex=%5Cs%2B&flags=g
 */
const SPACES = /\s+/g;

function key(): string | null {
  return usableKey(serverEnv().ROXI_KEY);
}

function sealText(text: string): string {
  const current = key();
  if (!current) throw new DomainError('integration_unconfigured', 'roxi.memory.error.unavailable');
  return seal(current, PURPOSE, text);
}

function openText(sealed: string | null): string {
  if (!sealed) return '';
  try {
    return unsealAny([key(), usableKey(serverEnv().ROXI_KEY_PREVIOUS)], PURPOSE, sealed);
  } catch {
    return '';
  }
}

function cleanName(value: unknown): string {
  return typeof value === 'string' ? value.replace(CONTROL, ' ').replace(SPACES, ' ').trim().slice(0, NAME_MAX) : '';
}

/**
 * A phone number as WhatsApp wants it: digits with the country code. A number
 * written with "+" or "00" is already international; a short one is local and
 * gets the member's country prefix. Empty means no phone; null means it is not
 * a phone number.
 */
export function normalizePhone(value: unknown, countryPrefix: string | null): string | null | '' {
  const typed = typeof value === 'string' ? value.trim() : '';
  if (!typed) return '';
  const international = typed.startsWith('+') || typed.startsWith('00');
  const allDigits = typed.replace(NOT_DIGIT, '');
  // "00" is the international call prefix, not part of the number: "0050588887777" is 50588887777.
  const digits = typed.startsWith('00') ? allDigits.slice('00'.length) : allDigits;
  const prefix = (countryPrefix ?? '').replace(NOT_DIGIT, '');
  const full = !international && prefix && digits.length <= LOCAL_MAX_DIGITS ? `${prefix}${digits}` : digits;
  return full.length >= PHONE_MIN_DIGITS && full.length <= PHONE_MAX_DIGITS ? full : null;
}

/** The dialling prefix of the country a place is in: what a number typed without one means there. */
export async function placePhonePrefix(executor: Executor, place: { code: string; path: readonly string[] }): Promise<string | null> {
  const [country] = await executor
    .select({ prefix: locations.phonePrefix })
    .from(locations)
    .where(and(inArray(locations.code, [place.code, ...place.path]), isNotNull(locations.phonePrefix)))
    .limit(1);
  return country?.prefix ?? null;
}

/** The dialling prefix of the country the member lives in, from the place on their profile; null without one. */
export async function memberPhonePrefix(executor: Executor, userId: string): Promise<string | null> {
  const [row] = await executor
    .select({ code: locations.code, path: locations.path })
    .from(userProfiles)
    .innerJoin(locations, eq(locations.id, userProfiles.locationId))
    .where(eq(userProfiles.userId, userId))
    .limit(1);
  return row ? placePhonePrefix(executor, { code: row.code, path: (row.path as string[] | null) ?? [] }) : null;
}

export type Balance = { currency: string; amount: number };

export type FiadoPerson = {
  id: string;
  name: string;
  phone: string | null;
  /** What they owe, per currency; negative when they paid more than they owed. */
  balances: Balance[];
  /** The day of their latest debt or payment, or null when there is none yet. */
  lastDay: string | null;
};

export type FiadoBook = {
  people: FiadoPerson[];
  /** Everything owed to the member, per currency: the sum of what each person still owes. */
  owed: Balance[];
  /** The member's own currency, the one new debts are written in; null until they choose where they live. */
  currency: string | null;
};

const signedSum = sql<string>`coalesce(sum(case ${roxiBusinessEntries.kind} when 'owed_to_me' then ${roxiBusinessEntries.amountMinor} when 'paid_to_me' then -${roxiBusinessEntries.amountMinor} else 0 end), 0)`;

/** The whole book: each person with what they owe, those who owe the most first. */
export async function fiadoBook(executor: Executor, userId: string): Promise<FiadoBook> {
  const [people, sums, clock] = await Promise.all([
    executor.select().from(roxiFiadoPeople).where(eq(roxiFiadoPeople.userId, userId)),
    executor
      .select({ personId: roxiBusinessEntries.personId, currency: roxiBusinessEntries.currency, balance: signedSum, lastDay: sql<string>`max(${roxiBusinessEntries.occurredOn})` })
      .from(roxiBusinessEntries)
      .where(and(eq(roxiBusinessEntries.userId, userId), isNotNull(roxiBusinessEntries.personId), isNull(roxiBusinessEntries.voidedAt)))
      .groupBy(roxiBusinessEntries.personId, roxiBusinessEntries.currency),
    memberClock(executor, userId),
  ]);
  const view: FiadoPerson[] = people.map((person) => {
    const own = sums.filter((row) => row.personId === person.id);
    return {
      id: person.id,
      name: openText(person.nameSealed),
      phone: openText(person.phoneSealed) || null,
      balances: own.map((row) => ({ currency: row.currency, amount: Number(row.balance) / CENTS })).filter((balance) => balance.amount !== 0),
      lastDay: own.reduce<string | null>((latest, row) => (latest === null || row.lastDay > latest ? row.lastDay : latest), null),
    };
  });
  const owing = (person: FiadoPerson) => person.balances.reduce((sum, balance) => sum + Math.max(0, balance.amount), 0);
  view.sort((a, b) => owing(b) - owing(a) || a.name.localeCompare(b.name));
  const currencies = [...new Set(view.flatMap((person) => person.balances.map((balance) => balance.currency)))].sort();
  const owed = currencies
    .map((currency) => ({
      currency,
      amount: view.flatMap((person) => person.balances).filter((balance) => balance.currency === currency).reduce((sum, balance) => sum + Math.max(0, balance.amount), 0),
    }))
    .filter((balance) => balance.amount > 0);
  return { people: view, owed, currency: clock.currency };
}

export async function addPerson(executor: Executor, userId: string, input: { name: unknown; phone: unknown }): Promise<{ id: string }> {
  const name = cleanName(input.name);
  if (!name) throw errors.validation('roxi.fiado.error.name');
  const phone = normalizePhone(input.phone, await memberPhonePrefix(executor, userId));
  if (phone === null) throw errors.validation('roxi.fiado.error.phone');
  const [{ n } = { n: 0 }] = await executor.select({ n: sql<number>`count(*)::int` }).from(roxiFiadoPeople).where(eq(roxiFiadoPeople.userId, userId));
  if (Number(n) >= PEOPLE_MAX) throw errors.conflict('roxi.fiado.error.limit', { limit: PEOPLE_MAX });
  const [row] = await executor
    .insert(roxiFiadoPeople)
    .values({ userId, nameSealed: sealText(name), phoneSealed: phone ? sealText(phone) : null })
    .returning({ id: roxiFiadoPeople.id });
  return { id: row!.id };
}

async function ownPerson(executor: Executor, userId: string, personId: string) {
  if (!UUID.test(personId)) throw errors.notFound('roxi_fiado_person');
  const [person] = await executor
    .select()
    .from(roxiFiadoPeople)
    .where(and(eq(roxiFiadoPeople.id, personId), eq(roxiFiadoPeople.userId, userId)))
    .limit(1);
  if (!person) throw errors.notFound('roxi_fiado_person');
  return person;
}

export type FiadoLine = { id: string; kind: 'owed_to_me' | 'paid_to_me'; amount: number; currency: string; day: string; note: string; voided: boolean };

/** One person's page: who they are, what they owe, and their history, newest first. */
export async function fiadoPerson(executor: Executor, userId: string, personId: string): Promise<{ person: FiadoPerson; lines: FiadoLine[] }> {
  await ownPerson(executor, userId, personId);
  const [book, rows] = await Promise.all([
    fiadoBook(executor, userId),
    executor
      .select()
      .from(roxiBusinessEntries)
      .where(and(eq(roxiBusinessEntries.userId, userId), eq(roxiBusinessEntries.personId, personId)))
      .orderBy(desc(roxiBusinessEntries.occurredOn), desc(roxiBusinessEntries.createdAt))
      .limit(ENTRIES_SHOWN),
  ]);
  const person = book.people.find((candidate) => candidate.id === personId)!;
  return {
    person,
    lines: rows.map((row) => ({
      id: row.id,
      kind: row.kind === 'paid_to_me' ? 'paid_to_me' : 'owed_to_me',
      amount: row.amountMinor / CENTS,
      currency: row.currency,
      day: row.occurredOn,
      note: openText(row.noteSealed),
      voided: row.voidedAt !== null,
    })),
  };
}

/**
 * A new debt or a payment, in the member's currency and on their today. The
 * entry id is the app's, chosen for the tap, so a retried request records once.
 */
export async function recordFiado(
  executor: Executor,
  userId: string,
  input: { personId: string; kind: 'owed_to_me' | 'paid_to_me'; amount: unknown; note?: unknown; entryId: string },
) {
  await ownPerson(executor, userId, input.personId);
  if (!UUID.test(input.entryId)) throw errors.validation('error.validation_failed');
  const clock = await memberClock(executor, userId);
  if (!clock.currency) throw errors.validation('roxi.fiado.error.place');
  return recordEntry(executor, userId, {
    kind: input.kind,
    amount: input.amount,
    currency: clock.currency,
    day: clock.today,
    note: typeof input.note === 'string' ? input.note : undefined,
    personId: input.personId,
    id: input.entryId,
  });
}

/** A mistake: the entry stays in the history, crossed out, and stops counting. */
export async function voidFiado(executor: Executor, userId: string, input: { personId: string; entryId: string }): Promise<void> {
  await ownPerson(executor, userId, input.personId);
  await voidEntry(executor, userId, input.entryId);
}

/** "Borrar de la libreta": the person and everything written about them go, for good. */
export async function forgetPerson(executor: Executor, userId: string, personId: string): Promise<void> {
  await ownPerson(executor, userId, personId);
  await executor.delete(roxiFiadoPeople).where(and(eq(roxiFiadoPeople.id, personId), eq(roxiFiadoPeople.userId, userId)));
}
