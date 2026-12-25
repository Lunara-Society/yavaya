import type { Locale } from '@/i18n/config';
import { easyEn } from './en';
import { easyEs } from './es';

/** The simple screen (docs/roxi/EASY.md). What goes to the browser is plain text: it fills in what is between braces. */
export type EasyWords = Record<
  | 'title' | 'lead' | 'description' | 'who' | 'whoHint' | 'country' | 'people' | 'peopleHint' | 'name' | 'phone' | 'via' | 'viaCall' | 'viaWhatsapp' | 'photo' | 'photoChange' | 'remove' | 'add' | 'see' | 'send' | 'sendHint' | 'sendText'
  | 'received' | 'receivedCheck' | 'keep' | 'no' | 'needPerson' | 'noRoom'
  | 'morning' | 'afternoon' | 'night' | 'listen' | 'quiet' | 'call' | 'write' | 'roxi' | 'roxiHint' | 'well' | 'wellHint' | 'wellSaid' | 'wellText' | 'wellFailed' | 'help' | 'helpHint' | 'today' | 'todayHint' | 'todayAsk'
  | 'ambulance' | 'police' | 'fire' | 'back' | 'notUs' | 'change' | 'leave' | 'install' | 'installApple' | 'spoken',
  string
>;
const WORDS: Record<Locale, EasyWords> = { es: easyEs, en: easyEn };
export const easyWords = (locale: Locale): EasyWords => WORDS[locale];
