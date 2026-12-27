import { SEARCH_RULES } from '@/config/business-rules';
import { sound } from '@/server/domains/roxi/guides/listen';
import { hasPrice, type How } from './fit';
import { hasDigit } from './letters';
import { LITTLE } from './names';
import { anyPrice, instead, KNOWN_WORDS, understand, isKnown, type Look } from './understand';

/**
 * Looking for something step by step, until there is something to show: what was asked for; the same with a typing mistake put
 * right; at any price; and what is closest. Which step it was is always said, so that nobody takes the closest for what they asked.
 */
export type Step = 'all' | 'respelled' | 'any_price' | 'closest';
export type Respelled = { from: string; to: string };
export type Sought<T> = { found: T; look?: Look; step: Step; respelled: readonly Respelled[] };

/** How many letters are wrong, missing, left over or swapped, up to `most`; more than that is `most + 1`. */
export function apart(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let [before, last] = [[] as number[], Array.from({ length: b.length + 1 }, (_, i) => i)];
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      let least = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) least = Math.min(least, before[j - 2]! + 1);
      row.push(least);
    }
    if (Math.min(...row) > most) return most + 1;
    [before, last] = [last, row];
  }
  return Math.min(last[b.length]!, most + 1);
}

/** The word that was meant, or none. Compared by sound; `words` come the most used first, and the ads' own go before ours. */
export function meant(word: string, words: readonly string[]): string | undefined {
  const heard = sound(word);
  if (hasDigit(word) || isKnown(word)) return undefined;
  const most = word.length >= SEARCH_RULES.twoWrongFrom ? 2 : word.length >= SEARCH_RULES.oneWrongFrom ? 1 : 0;
  let [best, wrong] = [undefined as string | undefined, most + 1];
  for (const other of [...words, ...KNOWN_WORDS]) {
    if (other === word || hasDigit(other) || LITTLE.has(other)) continue;
    // By sound alone, a short word may be meant too.
    const far = apart(heard, sound(other), Math.min(most, wrong - 1));
    if (far < wrong) [best, wrong] = [other, far];
    if (wrong === 0) return best;
  }
  // "Refrig": a word that was only begun.
  const begun = word.length >= SEARCH_RULES.begunFrom ? words.find((other) => !LITTLE.has(other) && sound(other).startsWith(heard)) : undefined;
  return begun ?? best;
}

export async function seek<T>(
  query: string | undefined,
  { page = 1, any, words, run, last = 'closest' }: {
    page?: number;
    any: (found: NoInfer<T>) => boolean;
    /** The words of what there is, the most used first. Only asked for when nothing fits. */
    words: () => Promise<readonly string[]>;
    /** Write it first, so that the types of the rest follow from it. */
    run: (look: Look | undefined, how: How, page: number) => Promise<T>;
    /** The last step that is good enough, for whoever cannot say which one it was. */
    last?: Step;
  },
): Promise<Sought<T>> {
  const look = query ? understand(query) : undefined;
  const first = await run(look, 'all', page);
  const asked: Sought<T> = { found: first, look, step: 'all', respelled: [] };
  if (!look || any(first)) return asked;
  // A page after the last one is still of the same step.
  const attempt = async (step: Step, at: Look, how: How, respelled: readonly Respelled[]): Promise<Sought<T> | null> => {
    const found = await run(at, how, page);
    if (any(found) || (page > 1 && any(await run(at, how, 1)))) return { found, look: at, step, respelled };
    return null;
  };
  if (page > 1 && any(await run(look, 'all', 1))) return asked;

  let [now, respelled] = [look, [] as Respelled[]];
  if (last !== 'all' && look.groups.length) {
    const there = await words();
    const right = new Map<string, string>();
    for (const { said, any: names } of look.groups) {
      const pattern = new RegExp(names);
      if (said.includes(' ') || there.some((word) => pattern.test(word))) continue;
      const word = meant(said, there);
      if (word) right.set(said, word);
    }
    if (right.size) {
      now = instead(look, right);
      respelled = [...right].map(([from, to]) => ({ from, to }));
      const found = await attempt('respelled', now, 'all', respelled);
      if (found) return found;
    }
  }
  if (last === 'any_price' || last === 'closest') {
    const free = anyPrice(now);
    if (hasPrice(now)) {
      const found = await attempt('any_price', free, 'all', respelled);
      if (found) return { ...found, look: now };
    }
    if (last === 'closest' && now.groups.length > 1) {
      const found = await attempt('closest', free, 'closest', respelled);
      if (found) return { ...found, look: now };
    }
  }
  return asked;
}
