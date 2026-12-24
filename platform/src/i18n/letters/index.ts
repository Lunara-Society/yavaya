import type { Locale } from '@/i18n/config';
import { lettersEn } from './en';
import { lettersEs } from './es';
import type { LettersContent } from './type';

export { labelOf, type LettersContent } from './type';
const WORDS: Record<Locale, LettersContent> = { es: lettersEs, en: lettersEn };
/** Both languages: for the server. A page that runs on somebody's telephone gets only its own (src/ui/roxi/letter/{es,en}.tsx). */
export const letterWords = (locale: Locale): LettersContent => WORDS[locale] ?? lettersEs;
