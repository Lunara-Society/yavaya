import type { Locale } from '@/i18n/config';
import type { PaperSize } from '@/config/papers';
import type { Look } from '@/ui/papers/scan';
import { papersEn } from './en';
import { papersEs } from './es';

/** "Tus papeles en un PDF" (docs/roxi/PAPERS.md): on the page and in the conversation. */
export type PapersWords = {
  page: Record<'title' | 'description' | 'h1' | 'lead' | 'before' | 'take' | 'choose' | 'more' | 'working' | 'pages' | 'pageOf' | 'fix' | 'back' | 'forward' | 'remove' | 'corners' | 'cornersHint' | 'corner' | 'whole' | 'turn' | 'isCard' | 'look' | 'done' | 'name' | 'nameHint' | 'size' | 'together' | 'togetherHint' | 'send' | 'save' | 'saved' | 'making' | 'weighs' | 'clear' | 'private' | 'official', string>;
  looks: Record<Look, { button: string; hint: string }>;
  sizes: Record<PaperSize, { button: string; hint: string }>;
  trouble: Record<'photo' | 'full' | 'failed', string>;
  chat: { line: string; how: string; button: string };
};
const WORDS: Record<Locale, PapersWords> = { es: papersEs, en: papersEn };
export const papersWords = (locale: Locale): PapersWords => WORDS[locale];
