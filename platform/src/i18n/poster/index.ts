import type { Locale } from '@/i18n/config';
import type { PosterKind, PosterShape } from '@/config/poster';
import type { Layout, PaletteName } from '@/ui/poster/looks';
import { posterEn } from './en';
import { posterEs } from './es';

/** "Roxi te hace la imagen" (docs/roxi/POSTER.md): on the page, on the picture and in the conversation. */
export type PosterExample = { title: string; line: string; /** An amount in their coin, or words. */ price: number | string; rows: ReadonlyArray<readonly [string, number]>; foot: string };
export type PosterWords = {
  kinds: Record<PosterKind, { button: string; example: PosterExample }>;
  shapes: Record<PosterShape, { button: string; hint: string }>;
  layouts: Record<Layout, string>;
  palettes: Record<PaletteName, string>;
  /** Small, at the foot of the picture, if they leave it. */
  credit: string;
  page: Record<'title' | 'description' | 'h1' | 'lead' | 'kind' | 'titleLabel' | 'line' | 'price' | 'rows' | 'rowsHint' | 'foot' | 'photo' | 'photoHint' | 'choose' | 'change' | 'remove' | 'light' | 'move' | 'layout' | 'palette' | 'shape' | 'ink' | 'send' | 'save' | 'savePdf' | 'saved' | 'creditLabel' | 'private' | 'seen', string>;
  trouble: Record<'title' | 'photo' | 'failed', string>;
  /** Roxi, in the conversation. "{title}" is what goes in large letters. */
  chat: { ready: string; plain: string; button: string };
  /** On a text that she wrote with them, and among what can be asked of her. */
  door: string;
};

const WORDS: Record<Locale, PosterWords> = { es: posterEs, en: posterEn };
export const posterWords = (locale: Locale): PosterWords => WORDS[locale];
