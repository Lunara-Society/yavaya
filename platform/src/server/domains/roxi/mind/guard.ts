import { DO } from './prompt';

/**
 * What the brain wrote, before anybody reads it (docs/roxi/BRAIN.md). A model can be talked round and can make things up
 * with great confidence; this cannot. It takes out what she never says (a telephone, an address of the internet or a dose
 * that nobody gave her), the signs that a voice would read aloud, and what is too long for a telephone.
 */
export type Checked = { lines: string[] } | { does: string } | { health: true } | null;

const LONGEST = 1_500;
const LONGEST_ORDER = 300;

/** "HACER: recuérdame…", alone or after a word of courtesy. Matches "HACER: peligro"; rejects "vamos a hacer: una lista". Tester: https://regex101.com/?flavor=javascript&flags=m&regex=%5E%5CW%7B0%2C3%7DHACER%3A%5Cs*(.%2B)%24 */
const ORDER = new RegExp(`^\\W{0,3}${DO}\\s*(.+)$`, 'm');
/** What it was thinking, when it says so. Matches "<think>…</think>". Tester: https://regex101.com/?flavor=javascript&flags=gs&regex=%3C(think%7Cthought%7Creasoning)%3E.*%3F(%3C%5C%2F%5C1%3E%7C%24) */
const THOUGHTS = /<(think|thought|reasoning)>.*?(<\/\1>|$)/gs;
/** "**", "__", "`" and the "#" of a title. Tester: https://regex101.com/?flavor=javascript&flags=gm&regex=%5C*%5C*%7C__%7C%60%2B%7C%5E%5Cs*%23%7B1%2C6%7D%5Cs%2B */
export const MARKS = /\*\*|__|`+|^\s*#{1,6}\s+/gm;
/** The start of a point: "* ", "• ", "– ", "- ". Matches "* Lava el arroz"; rejects "-5 grados". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cs*%5B*%E2%80%A2%E2%80%93%E2%80%94-%5D%5Cs%2B */
const POINT = /^\s*[*•–—-]\s+/;
/** Pictures: a voice would read their names. Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5Cp%7BExtended_Pictographic%7D%5CuFE0F%3F */
export const PICTURES = /\p{Extended_Pictographic}\uFE0F?/gu;
/** An address of the internet or of mail. Matches "www.migob.gob.ni", "https://x.com/a" and "a@b.com"; rejects "etc." and "3.50". Tester: https://regex101.com/?flavor=javascript&flags=gi&regex=(%3F%3Ahttps%3F%3A%5C%2F%5C%2F%7Cwww%5C.)%5CS%2B%7C%5B%5Cw.%2B-%5D%2B%40%5B%5Cw-%5D%2B%5C.%5Cw%2B%7C%5Cb%5B%5Cw-%5D%2B%5C.(%3F%3Acom%7Corg%7Cnet%7Cgob%7Cgov%7Clat%7Cni%7Chn%7Cgt%7Csv%7Ccr%7Cpa%7Cmx)%5Cb%5B%5Cw.%5C%2F-%5D* */
export const ADDRESS = /(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+\.\w+|\b[\w-]+\.(?:com|org|net|gob|gov|lat|ni|hn|gt|sv|cr|pa|mx)\b[\w./-]*/gi;
/** A telephone: eight digits or more, together or in groups. Matches "2222-2115" and "+505 8888 7777"; rejects "1,500,000", "2026" and "2026-12-25". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=(%3F%3C!%5B%5Cd%2C.%5D)%5C%2B%3F%5Cd%7B3%2C4%7D%5B%20-%5D%3F%5Cd%7B4%7D(%3F%3A%5B%20-%5D%3F%5Cd%7B4%7D)%3F(%3F!%5B%5Cd%2C-%5D) */
export const TELEPHONE = /(?<![\d,.])\+?\d{3,4}[ -]?\d{4}(?:[ -]?\d{4})?(?![\d,-])/g;
/** "Llama al 911", "marca el 118". Tester: https://regex101.com/?flavor=javascript&flags=gi&regex=%5Cb(%3F%3Allam%7Cmarc%7Ccomunic%7Ccall%7Cdial)%5Cp%7BL%7D*%5B%5E.%5Cn%5D%7B0%2C30%7D%3F%5Cb(%5Cd%7B3%2C4%7D)%5Cb */
const SHORT_NUMBER = /\b(?:llam|marc|comunic|call|dial)\p{L}*[^.\n]{0,30}?\b(\d{3,4})\b/giu;
/** How much of a medicine to take. Matches "500 mg", "dos pastillas cada 8 horas" and "10 gotas"; rejects "3 pastillas de jabón". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%5Cb%5Cd%2B(%3F%3A%5B.%2C%5D%5Cd%2B)%3F%5Cs%3F(%3F%3Amg%7Cmiligramos)%5Cb */
export const DOSE = /\b\d+(?:[.,]\d+)?\s?(?:mg|miligramos?|mcg)\b|\b(?:\d+|una?|dos|tres|media)\s+(?:pastillas?|tabletas?|c[aá]psulas?|gotas|cucharaditas?|inyecci[oó]n(?:es)?)\s+(?:cada|al d[ií]a|por d[ií]a|diari)/iu;
/** Where one sentence ends and the next begins. */
const SENTENCES = /(?<=[.!?…])\s+(?=[¿¡"«\p{Lu}])/u;
/** "yavaya.lat" is ours. */
const OURS = /^(?:https?:\/\/)?(?:www\.)?yavaya\.lat\b/i;
const NOT_DIGITS = /\D/g;

/** Everything after the last sentence that was finished. Matches " y después se" in "Lava el arroz. y después se". Tester: https://regex101.com/?flavor=javascript&flags=s&regex=(%3F%3C%3D%5B.!%3F%E2%80%A6%5D%5B%22%C2%BB)%5D%3F)%5B%5E.!%3F%E2%80%A6%5D*%24 */
const UNFINISHED = /(?<=[.!?…]["»)]?)[^.!?…]*$/s;

/** `given`: everything she was told or that the person wrote. What is in there, she may repeat. `cut`: it ran out of room in the middle of a sentence. */
export function check(raw: string, given: string, cut = false): Checked {
  const whole = raw.replace(THOUGHTS, '').replace(MARKS, '').replace(PICTURES, '').trim();
  const text = cut ? whole.replace(UNFINISHED, '') : whole;
  if (!text) return null;
  const order = ORDER.exec(text)?.[1]?.trim();
  if (order) return { does: order.slice(0, LONGEST_ORDER) };
  // It said its instructions back instead of following them.
  if (text.includes(DO)) return null;
  // The dose of somebody's own recipe may be read back; one of hers, never.
  if (DOSE.test(text) && !DOSE.test(given)) return { health: true };
  const known = given.toLowerCase();
  const digits = given.replace(NOT_DIGITS, '');
  const madeUp = (sentence: string): boolean =>
    [...sentence.matchAll(ADDRESS)].some(([address]) => !OURS.test(address) && !known.includes(address.toLowerCase().replace(/[.,;:)]+$/, '')))
    || [...sentence.matchAll(TELEPHONE)].some(([number]) => !digits.includes(number.replace(NOT_DIGITS, '')))
    || [...sentence.matchAll(SHORT_NUMBER)].some(([, number]) => !known.includes(number!));
  const lines: string[] = [];
  let left = LONGEST;
  for (const paragraph of text.split('\n')) {
    const point = POINT.test(paragraph);
    const said = paragraph.replace(POINT, '').trim().split(SENTENCES).filter((sentence) => !madeUp(sentence));
    // What does not fit is left out by whole sentences.
    const kept: string[] = [];
    for (const sentence of said) { if (sentence.length > left) { left = 0; break; } left -= sentence.length + 1; kept.push(sentence); }
    const line = kept.join(' ').trim();
    if (line) lines.push(point ? `- ${line}` : line);
    if (left <= 0) break;
  }
  return lines.length ? { lines } : null;
}
