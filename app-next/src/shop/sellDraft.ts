import { readPasted } from './paste.ts';

/** What the sell form holds, kept on the phone until it is published (Sell.tsx). */
export type SellDraft = {
  title: string;
  price: string;
  /** The money the price was said in (paste.ts, moneyFor); nothing means the town's own. */
  currency?: string;
  description: string;
  category: string;
  /** False once the member chose a category themselves: the name no longer changes it. */
  guessed: boolean;
  condition: string;
};
export const EMPTY_SELL: SellDraft = { title: '', price: '', description: '', category: '', guessed: true, condition: 'used' };

/** The server's MERCADITO_RULES.descriptionMinLength (platform/src/config/business-rules.ts). */
const DESCRIPTION_MIN = 10;

/** What a new name tells about the rest: its category, and its state when the name says it. Never over what the member chose. */
export function withTitle(draft: SellDraft, title: string): SellDraft {
  const read = readPasted(title);
  return { ...draft, title, ...(draft.guessed ? { category: read.category ?? '' } : {}), condition: read.condition ?? draft.condition };
}

/**
 * The description to publish. When the member wrote none, it is what they did say, name and state,
 * in one plain sentence: nothing is added that they did not tell us.
 */
export function describe(draft: SellDraft, condition: string): string {
  const own = draft.description.trim();
  if (own.length >= DESCRIPTION_MIN) return own;
  return [own || draft.title.trim(), condition && condition !== 'No aplica' ? `Estado: ${condition.toLowerCase()}` : ''].filter(Boolean).join('. ').padEnd(DESCRIPTION_MIN, '.');
}

/** The first thing missing, or null when it can be published. */
export function missingIn(draft: SellDraft, photos: number, place: boolean): 'photo' | 'name' | 'price' | 'place' | 'category' | null {
  if (photos === 0) return 'photo';
  if (draft.title.trim().length < 4) return 'name';
  if (!(Number.parseFloat(draft.price.replace(',', '.')) > 0)) return 'price';
  if (!place) return 'place';
  return draft.category ? null : 'category';
}

export const isEmpty = (draft: SellDraft): boolean => !draft.title && !draft.price && !draft.description;
