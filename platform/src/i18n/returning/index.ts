import type { Locale } from '@/i18n/config';
import type { ReturnId, ReturnTopic, ReturnWhen } from '@/server/domains/roxi/guides/returning';
import { returningEn } from './en';
import { returningEs } from './es';

/** "Volví a mi país" (docs/roxi/RETURN.md): in the conversation and on its page. */
export type ReturnText = { name: string; what: string; /** What was true when it was read, and may have changed (`knowUntil`). */ know?: string };
export type ReturnWords = {
  steps: Record<ReturnId, ReturnText>;
  when: Record<ReturnWhen, string>;
  /** How she begins: with whoever came back, and with whoever waits for somebody. */
  welcome: string; waits: string; askCountry: string;
  /** She looked and there is nothing; and she has not looked yet. */
  none: (country: string) => string; unread: (country: string) => string;
  /** There is something for that country, but not about what they asked. */
  notThis: (country: string) => string;
  care: string; careMore: string; free: string; read: (day: string) => string;
  all: (country: string) => string;
  /** On the buttons under what she says. */
  ask: Partial<Record<ReturnTopic, string>>;
  page: Record<'title' | 'lead' | 'description' | 'country' | 'call' | 'web' | 'done' | 'kept' | 'sources' | 'papers' | 'work' | 'tell' | 'talk' | 'careTitle' | 'freeTitle' | 'drawn' | 'changed' | 'lights' | 'finished', string> & { /** Sent to their people. */ here: (country: string) => string; count: (done: number, all: number) => string };
};

const WORDS: Record<Locale, ReturnWords> = { es: returningEs, en: returningEn };
export const returnWords = (locale: Locale): ReturnWords => WORDS[locale];
