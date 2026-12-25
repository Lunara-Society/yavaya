import type { Locale } from '@/i18n/config';
import type { SumKind } from '@/server/domains/roxi/guides/sum-kinds';
import type { Slot } from '@/server/domains/roxi/writing/sums-in-words';
import { writingEn } from './en';
import { writingEs } from './es';

type Lines = readonly string[];
/** What Roxi says when somebody writes to her (docs/roxi/WRITING.md). Short, warm, and never more than she knows. */
export type WritingWords = {
  ui: Record<'title' | 'lead' | 'placeholder' | 'send' | 'you' | 'thinking' | 'clear' | 'private' | 'failed' | 'again' | 'tooMany' | 'program' | 'guides' | 'openPaper' | 'call', string>;
  ask: Record<Slot, string>;
  asked: Record<SumKind | 'again' | 'guess' | 'byDay', string>;
  used: Record<'with' | 'wrong' | 'askVacation' | 'noSum', string>;
  say: Record<'hello' | 'thanks' | 'bye' | 'ok' | 'other' | 'who' | 'can_do' | 'yavaya' | 'tokens' | 'my_ads' | 'human' | 'humanHere' | 'weather' | 'news' | 'health' | 'my_account' | 'sorry' | 'asks_seller' | 'no_shop' | 'legal' | 'stop' | 'lost' | 'choose' | 'noVoice' | 'noPhoto', Lines> & { somethingElse: string; today: (day: string) => string; now: (hour: string) => string };
  danger: Record<'self_harm' | 'violence' | 'emergency', Lines> & Record<'police' | 'ambulance' | 'violeta' | 'professionals', string>;
  guide: Record<'askCountry' | 'more' | 'calculate', string> & { noFacts: (country: string) => string };
  paper: { ready: (title: string) => string; how: string; amount: (amount: string) => string };
  search: Record<'button' | 'care' | 'lawyers' | 'account' | 'leave' | 'mine' | 'about' | 'noAnimals' | 'noneNext' | 'see' | 'noWork' | 'services' | 'openServices' | 'what', string> & { found: (n: number, place: string | null) => string; foundAll: (place: string | null) => string; none: (query: string, place: string | null) => string };
  price: { range: (low: string, high: string, n: number) => string; middle: (median: string) => string; few: string };
  remind: Record<'title' | 'when' | 'sure' | 'daily' | 'yes' | 'no' | 'account' | 'calendar', string> & { at: (day: string, time: string) => string; line: (title: string, when: string) => string; saved: (when: string) => string; repeat: Record<'none' | 'weekly' | 'monthly' | 'yearly', string> };
  memory: Record<'ask' | 'what' | 'account' | 'here' | 'know' | 'found' | 'nothing' | 'reminders' | 'forget' | 'page' | 'join' | 'enter', string> & { saved: (text: string) => string; private: (n: number) => string };
};

const WRITING: Record<Locale, WritingWords> = { es: writingEs, en: writingEn };
/** Spanish is the fallback, never English. */
export const writingWords = (locale: Locale): WritingWords => WRITING[locale] ?? writingEs;
