import type { Locale } from '@/i18n/config';
import { studyEn } from './en';
import { studyEs } from './es';

/** "Repasa para tu examen" (docs/STUDY.md): on the page and in the conversation. */
export type StudyWords = Record<
  | 'title' | 'description' | 'h1' | 'lead' | 'mine' | 'make' | 'name' | 'nameHint' | 'exam' | 'notes' | 'notesHint' | 'notesExample' | 'count' | 'countOne' | 'alone' | 'over' | 'save' | 'begin' | 'cancel' | 'change' | 'remove' | 'removeSure' | 'yesRemove'
  | 'today' | 'noneToday' | 'learned' | 'examIn' | 'examTomorrow' | 'examToday' | 'show' | 'knew' | 'knewNot' | 'left' | 'aloud' | 'leave' | 'done' | 'tomorrow' | 'inDays' | 'again' | 'back'
  | 'send' | 'sendText' | 'tooLong' | 'leftOut' | 'shared' | 'sharedLead' | 'keep' | 'notKept' | 'full' | 'private' | 'untitled' | 'door' | 'button', string>;

const WORDS: Record<Locale, StudyWords> = { es: studyEs, en: studyEn };
export const studyWords = (locale: Locale): StudyWords => WORDS[locale];
