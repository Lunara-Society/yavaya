import type { Occasion } from '@/config/greeting';
import type { Locale } from '@/i18n/config';
import { greetingEn } from './en';
import { greetingEs } from './es';

/** "Roxi te felicita" (docs/roxi/GREETING.md): on the page, inside the video and in the conversation. */
type OccasionWords = { button: string; /** Cut out of the paper, one string for each. "{year}" is the one that begins. */ rows: ReadonlyArray<{ text: string; size: 'small' | 'large' }>; who: string; example: string; messages: readonly [string, string, string, string]; /** The name of the file that is sent. */ file: string };
export type GreetingWords = {
  occasions: Record<Occasion, OccasionWords>;
  /** Written in the video. "{name}" is whoever sends it. */
  from: string; made: string;
  page: Record<'title' | 'description' | 'h1' | 'lead' | 'occasion' | 'message' | 'own' | 'ownHint' | 'from' | 'fromExample' | 'more' | 'voice' | 'voiceHint' | 'record' | 'recording' | 'stop' | 'again' | 'remove' | 'voiceReady' | 'photo' | 'photoHint' | 'choose' | 'make' | 'making' | 'stay' | 'cancel' | 'ready' | 'send' | 'save' | 'link' | 'linkHint' | 'copied' | 'another' | 'hear' | 'hush' | 'private' | 'seen', string>;
  trouble: Record<'name' | 'microphone' | 'silence' | 'photo' | 'cannot' | 'failed', string>;
  /** Whoever opens a link that was sent to them. */
  open: Record<'title' | 'plain' | 'button' | 'again' | 'mine' | 'lead', string>;
  /** What goes with it on WhatsApp. "{name}", for whom. */
  sent: Record<Occasion, string>;
  /** Roxi, in the conversation. */
  chat: { ready: string; plain: string; button: string; /** On the day of the birthday that they asked to be reminded of. */ today: (name: string) => string };
};

const WORDS: Record<Locale, GreetingWords> = { es: greetingEs, en: greetingEn };
export const greetingWords = (locale: Locale): GreetingWords => WORDS[locale];
export const put = (text: string, values: Readonly<Record<string, string | number>>): string => Object.entries(values).reduce((all, [key, value]) => all.replaceAll(`{${key}}`, String(value)), text);
