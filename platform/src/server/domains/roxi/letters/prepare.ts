import type { Locale } from '@/i18n/config';
import { labelOf, letterWords } from '@/i18n/letters';
import { EVERY, FIELDS, INTEREST, isCurrency, letterPath, MOST_ITEMS, type Given, type Item, type LetterKind } from './kinds';
import { letterText, writeLetter } from './write';

/**
 * A paper for whoever asks in words: Roxi in a conversation, or a member's own
 * assistant. It gives the text, what is still missing, and a link to the paper
 * already filled in. What it says goes after the # of the link, which no
 * browser sends to any server, ours included; nothing is kept here.
 */
export type Prepared = { paper: string; text: string; still_missing: Array<{ field: string; ask: string }>; link: string };

const LONGEST = 900;
const said = (value: unknown): string => (typeof value === 'string' || typeof value === 'number' ? String(value).trim().slice(0, LONGEST) : '');

/** Things to charge for, as a model may send them: a list, or that list written as text. */
function readItems(value: unknown): Item[] {
  let list = value;
  if (typeof value === 'string') try { list = JSON.parse(value); } catch { return []; }
  if (!Array.isArray(list)) return [];
  return list.slice(0, MOST_ITEMS).map((one: Record<string, unknown>) => ({ what: said(one?.what), many: said(one?.many) || '1', each: said(one?.each) })).filter(({ what }) => what);
}

/** Keeps what this paper asks for and drops the rest, whatever was sent. */
export function readGiven(kind: LetterKind, raw: Record<string, unknown>): Given {
  const given: Record<string, unknown> = {};
  FIELDS[kind].ask.forEach((key) => {
    if (key === 'items') { given.items = readItems(raw.items); return; }
    const value = said(raw[key]);
    if (!value) return;
    if (key === 'currency' && !isCurrency(value.toUpperCase())) return;
    if (key === 'every' && !(EVERY as readonly string[]).includes(value)) return;
    if (key === 'interest' && !(INTEREST as readonly string[]).includes(value)) return;
    given[key] = key === 'currency' ? value.toUpperCase() : value;
  });
  return given as Given;
}

export function prepareLetter(kind: LetterKind, raw: Record<string, unknown>, locale: Locale, base: string): Prepared {
  const words = letterWords(locale);
  const given = readGiven(kind, raw);
  const { sheet, missing } = writeLetter(kind, given, locale, words);
  const hash = new URLSearchParams(Object.entries(given).flatMap(([key, value]) => (key === 'items' ? ((value as Item[]).length ? [[key, JSON.stringify(value)]] : []) : [[key, String(value)]])));
  return {
    paper: words.kinds[kind].title,
    text: letterText(sheet),
    still_missing: missing.map((key) => ({ field: key, ask: labelOf(words, kind, key).label })),
    link: `${base}${letterPath(kind)}${hash.size ? `#${hash.toString()}` : ''}`,
  };
}
