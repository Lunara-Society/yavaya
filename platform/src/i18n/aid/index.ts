import type { Locale } from '@/i18n/config';
import type { AidDoor, AidEach, AidFor, AidId } from '@/server/domains/roxi/guides/aid';
import { aidEn } from './en';
import { aidEs } from './es';

/** What is said of what a government gives (docs/roxi/AID.md): in the conversation and on its page. */
export type AidText = {
  name: string;
  /** Who it is for and what it asks for, as it would be said to somebody. */
  what: string;
  /** What to take. */
  take?: string;
  /** Where it is asked for. */
  where?: string;
  /** What is worth knowing before going. */
  know?: string;
};
export type AidWords = {
  aids: Record<AidId, AidText>;
  /** On the button, and what somebody would write. */
  who: Record<AidFor, string>;
  door: Record<AidDoor, string>;
  each: Record<AidEach, string>;
  range: (from: string, to: string) => string;
  fits: string; early: (years: number, from: number) => string; late: (to: number) => string;
  askWho: string; askCountry: string; again: string;
  /** Nothing that could be confirmed. */
  none: (country: string) => string;
  /** What is said under every answer: it is free, and who decides. */
  care: string; read: (day: string) => string;
  extension: (number: string) => string;
  all: (country: string) => string; near: string; people: string;
  page: Record<'title' | 'lead' | 'description' | 'country' | 'who' | 'everything' | 'gives' | 'notMoney' | 'take' | 'where' | 'know' | 'sources' | 'free' | 'freeText' | 'decide' | 'decideText' | 'talk' | 'call' | 'web' | 'link' | 'pick' | 'turn' | 'send', string> & { sendText: (name: string) => string; counted: (many: number, country: string) => string };
};

const WORDS: Record<Locale, AidWords> = { es: aidEs, en: aidEn };
export const aidWords = (locale: Locale): AidWords => WORDS[locale];
