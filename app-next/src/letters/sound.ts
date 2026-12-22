import { inOrder, wordsOf } from '../learn/speakFacts.ts';
import { signsIn } from './lessons.ts';

/**
 * What was understood of something read out loud in Spanish. The phone writes what it hears its own way ("6" for "seis"),
 * so both are taken to how they sound here, where "s" and "z", "b" and "v", "ll" and "y" are one.
 */
const NUMBERS: Record<string, string> = {
  '1': 'uno', '2': 'dos', '3': 'tres', '4': 'cuatro', '5': 'cinco', '6': 'seis', '7': 'siete', '8': 'ocho', '9': 'nueve', '10': 'diez', '11': 'once', '12': 'doce', '15': 'quince', '20': 'veinte', '100': 'cien', '1000': 'mil', '1.000': 'mil', '1,000': 'mil',
};
/** Marks around a word. Matches "¿" and "." in "¿sí."; rejects letters and digits. Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5E%5B%5E%5Cp%7BL%7D%5Cp%7BN%7D%5D%2B%7C%5B%5E%5Cp%7BL%7D%5Cp%7BN%7D%5D%2B%24 */
const MARKS = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
/** What stands between words. Matches " "; rejects "a". Tester: https://regex101.com/?flavor=javascript&regex=%5Cs%2B */
const SPACES = /\s+/;
/** A sign that sounds as another one. The strong "ch" and the "g" of "guía" keep a name of their own. */
const SOUNDS: Record<string, string> = { que: 'k', c: 'k', gue: 'g', ge: 'j', ce: 's', z: 's', h: '', v: 'b', ll: 'y', w: 'gu', ch: 'C' };
export function soundOf(word: string): string {
  const plain = word.toLowerCase().replace(MARKS, '');
  // Alone, "y" is a vowel.
  return plain === 'y' ? 'i' : signsIn(NUMBERS[plain] ?? plain).map((sign) => SOUNDS[sign] ?? sign).join('');
}
/** Which words of what is written were heard, in their order. */
export const heardOf = (written: string, heard: string): boolean[] => inOrder(wordsOf(written).map(soundOf), heard.split(SPACES).filter(Boolean).map(soundOf));
export const wasHeard = (word: string, heard: string): boolean => heardOf(word, heard).every(Boolean);
