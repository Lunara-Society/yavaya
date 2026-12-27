import type { Blade, CutThing, CutUnit } from '@/config/cuts';
import type { Locale } from '@/i18n/config';
import { cutsEn } from './en';
import { cutsEs } from './es';

/** "¿Cómo lo corto?" (docs/CUTS.md): on the page and in the conversation. */
export type CutsWords = {
  /** One, and several. */
  things: Record<CutThing, readonly [one: string, many: string]>;
  units: Record<CutUnit, { name: string; short: string }>;
  blades: Record<Blade, string>;
  page: Record<'title' | 'description' | 'h1' | 'lead' | 'what' | 'bar' | 'unit' | 'pieces' | 'count' | 'length' | 'add' | 'remove' | 'more' | 'blade' | 'bladeHint' | 'price' | 'send' | 'print' | 'check' | 'private', string>;
  /** "{n}" bars, "{things}" by name, "{bar}" with its unit. */
  buy: string;
  surely: string; perhaps: string;
  /** Cutting each length by itself. */
  apart: string; costs: string; saves: string;
  /** How one of them is cut, and how several are. */
  one: string; several: string;
  left: string; nothingLeft: string; longest: string;
  tooLong: string; tooMany: string; missing: string;
  chat: { button: string; blade: string; outOf: string; askPieces: string };
  door: string;
};

const WORDS: Record<Locale, CutsWords> = { es: cutsEs, en: cutsEn };
export const cutsWords = (locale: Locale): CutsWords => WORDS[locale];
