import type { Currency, Every, FieldKey, Interest, LetterKind } from '@/server/domains/roxi/letters/kinds';
import type { Pen, Sheet } from '@/server/domains/roxi/letters/write';

type Label = { label: string; hint?: string };
/** Roxi's letters and receipts, in one language: the page, what is asked, and the papers themselves. */
export type LettersContent = {
  ui: Record<
    | 'title' | 'heading' | 'lead' | 'back' | 'optional' | 'choose' | 'private' | 'remember' | 'forget' | 'send' | 'save' | 'copy' | 'copied' | 'sign' | 'signAs' | 'signHere' | 'clear' | 'done' | 'cancel' | 'preview'
    | 'addItem' | 'removeItem' | 'itemWhat' | 'itemMany' | 'itemEach' | 'notary' | 'finger' | 'idByHand' | 'failed' | 'making' | 'more' | 'guide' | 'shelf' | 'shelfLead' | 'shelfAll' | 'date',
    string
  > & { file: (title: string) => string; page: (n: number, of: number) => string };
  kinds: Record<LetterKind, { title: string; line: string }>;
  fields: Record<FieldKey, Label>;
  /** What a field is called in one paper, when it is not what it is called in the others. */
  named: Partial<Record<LetterKind, Partial<Record<FieldKey, Label>>>>;
  currencies: Record<Currency, string>;
  every: Record<Every, string>;
  interest: Record<Interest, string>;
  write: Record<LetterKind, (pen: Pen) => Sheet>;
};

export const labelOf = (words: LettersContent, kind: LetterKind, key: FieldKey): Label => words.named[kind]?.[key] ?? words.fields[key];
