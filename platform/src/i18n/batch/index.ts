import type { BatchUnit } from '@/config/batch';
import type { Locale } from '@/i18n/config';
import { batchEn } from './en';
import { batchEs } from './es';

/** "¿Para cuántos me alcanza?" (docs/BATCH.md): on the page and in the conversation. */
export type BatchWords = {
  /** One, and several. */
  units: Record<BatchUnit, readonly [one: string, many: string]>;
  kinds: Record<'weight' | 'liquid' | 'count', string>;
  page: Record<'title' | 'description' | 'h1' | 'lead' | 'example' | 'what' | 'makes' | 'parts' | 'name' | 'use' | 'have' | 'unit' | 'add' | 'remove' | 'want' | 'each' | 'left' | 'lefts' | 'send' | 'list' | 'listAsk' | 'missing' | 'private', string>;
  /** "{n}", and "{what}" with its space before it, or nothing. */
  reach: string; reachOne: string; none: string;
  first: string; firsts: string; unknown: string;
  /** When they said what there is, and when they only asked what it takes. */
  want: string; needs: string; enough: string;
  /** "{n} {unit}" of "{name}". */
  of: string; pieces: string;
  chat: { button: string; ask: string };
  door: string;
  /** What the page opens with. */
  first_batch: { what: string; parts: readonly string[] };
};

const WORDS: Record<Locale, BatchWords> = { es: batchEs, en: batchEn };
export const batchWords = (locale: Locale): BatchWords => WORDS[locale];
