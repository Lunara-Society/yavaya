import type { Locale } from '@/i18n/config';
import type { Kind } from '@/server/domains/roxi/shield';
import type { Sign } from '@/server/domains/roxi/writing/scam';
import { shieldEn } from './en';
import { shieldEs } from './es';

/** "El escudo de todos" (docs/roxi/SHIELD.md): its page, and what she says of what goes around. */
export type ShieldWords = Record<
  'title' | 'lead' | 'description' | 'paste' | 'placeholder' | 'send' | 'free' | 'drawn' | 'around' | 'quiet' | 'looks' | 'looksLead' | 'example' | 'why' | 'what' | 'tell' | 'tellText' | 'how' | 'howText' | 'never' | 'neverText' | 'sources' | 'goes',
  string
> & {
  /** `about`: how it is called in the middle of a sentence. `message`: one written for this page, with what gives it away. */
  kinds: Record<Kind, { name: string; about: string; message: ReadonlyArray<string | readonly [string, Sign]> }>;
  /** Told when they come to talk to her. */
  news: (about: string) => string;
};

const WORDS: Record<Locale, ShieldWords> = { es: shieldEs, en: shieldEn };
export const shieldWords = (locale: Locale): ShieldWords => WORDS[locale];
