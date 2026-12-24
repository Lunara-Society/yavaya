/**
 * The papers that Roxi writes (docs/roxi/LETTERS.md): what each one needs.
 * Its words are in src/i18n/letters, and how it is put together in write.ts.
 */
export const LETTER_KINDS = ['receipt', 'debt_deal', 'quote', 'resignation', 'job_letter', 'recommendation', 'work_proof', 'pay_claim', 'leave_home', 'repair_home', 'complaint', 'authorise', 'school', 'invitation'] as const;
export type LetterKind = (typeof LETTER_KINDS)[number];
export const isLetter = (value: unknown): value is LetterKind => (LETTER_KINDS as readonly unknown[]).includes(value);

/** The page of each one, in the words people look for. */
export const LETTER_PAGES: Record<LetterKind, string> = {
  receipt: 'recibo-de-dinero', debt_deal: 'acuerdo-de-pago', quote: 'cotizacion', resignation: 'carta-de-renuncia', job_letter: 'carta-para-pedir-trabajo', recommendation: 'carta-de-recomendacion', work_proof: 'constancia-de-trabajo',
  pay_claim: 'pedir-lo-que-me-deben', leave_home: 'aviso-de-que-dejo-la-casa', repair_home: 'pedir-un-arreglo', complaint: 'reclamo', authorise: 'autorizacion', school: 'permiso-para-la-escuela', invitation: 'invitacion',
};
export const letterPath = (kind: LetterKind): `/${string}` => `/roxi/cartas/${LETTER_PAGES[kind]}`;
export const letterAt = (page: string): LetterKind | undefined => LETTER_KINDS.find((kind) => LETTER_PAGES[kind] === page);

export const FIELD_KEYS = [
  'me', 'other', 'company', 'role', 'place', 'phone', 'date', 'money', 'currency', 'what', 'items', 'valid', 'note', 'last', 'can', 'known', 'as', 'good', 'start', 'times', 'every', 'first', 'interest',
  'since', 'until', 'address', 'bought', 'boughtOn', 'want', 'child', 'grade', 'school', 'from', 'to', 'reason', 'occasion', 'time', 'where',
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];
export type FieldShape = 'text' | 'long' | 'amount' | 'whole' | 'date' | 'time' | 'phone' | 'items' | 'currency' | 'every' | 'interest';

const SHAPES: Partial<Record<FieldKey, FieldShape>> = {
  phone: 'phone', date: 'date', money: 'amount', currency: 'currency', what: 'text', items: 'items', valid: 'date', note: 'long', last: 'date', can: 'long', good: 'long', start: 'date', times: 'whole', every: 'every', first: 'date',
  interest: 'interest', until: 'date', boughtOn: 'date', from: 'date', to: 'date', time: 'time',
};
/** What somebody writes at length in one paper is a line in another. */
const LONG: Partial<Record<LetterKind, readonly FieldKey[]>> = { complaint: ['what'], repair_home: ['what'] };
export const shapeOf = (kind: LetterKind, key: FieldKey): FieldShape => (LONG[kind]?.includes(key) ? 'long' : (SHAPES[key] ?? 'text'));

/** In the order in which they are asked. `optional` ones leave no blank on the paper. */
export const FIELDS: Record<LetterKind, { ask: readonly FieldKey[]; optional?: readonly FieldKey[] }> = {
  receipt: { ask: ['me', 'other', 'money', 'currency', 'what', 'place', 'date'] },
  debt_deal: { ask: ['me', 'other', 'money', 'currency', 'times', 'every', 'first', 'interest', 'place', 'date'] },
  quote: { ask: ['me', 'other', 'items', 'currency', 'valid', 'note', 'phone', 'place', 'date'], optional: ['note', 'phone'] },
  resignation: { ask: ['me', 'company', 'role', 'last', 'place', 'date'] },
  job_letter: { ask: ['me', 'company', 'role', 'can', 'phone', 'place', 'date'] },
  recommendation: { ask: ['me', 'other', 'known', 'as', 'good', 'phone', 'place', 'date'] },
  work_proof: { ask: ['me', 'company', 'other', 'role', 'start', 'money', 'currency', 'phone', 'place', 'date'], optional: ['money', 'currency'] },
  pay_claim: { ask: ['me', 'company', 'what', 'money', 'currency', 'until', 'phone', 'place', 'date'] },
  leave_home: { ask: ['me', 'other', 'address', 'last', 'phone', 'place', 'date'] },
  repair_home: { ask: ['me', 'other', 'address', 'what', 'since', 'until', 'phone', 'place', 'date'], optional: ['since'] },
  complaint: { ask: ['me', 'company', 'bought', 'boughtOn', 'what', 'want', 'phone', 'place', 'date'] },
  authorise: { ask: ['me', 'other', 'what', 'where', 'until', 'phone', 'place', 'date'] },
  school: { ask: ['me', 'child', 'grade', 'school', 'from', 'to', 'reason', 'place', 'date'] },
  invitation: { ask: ['occasion', 'me', 'from', 'time', 'where', 'note', 'phone'], optional: ['note', 'phone'] },
};
export const isOptional = (kind: LetterKind, key: FieldKey): boolean => FIELDS[kind].optional?.includes(key) ?? false;

/** What a telephone may keep, if its owner says so: the same in every paper. Nothing else is ever kept. */
export const ABOUT_ME = ['me', 'place', 'phone'] as const satisfies readonly FieldKey[];

/** The money of each country, and of who sends it. */
export const CURRENCIES = ['NIO', 'GTQ', 'HNL', 'CRC', 'USD', 'PAB', 'MXN', 'BZD', 'EUR'] as const;
export type Currency = (typeof CURRENCIES)[number];
export const isCurrency = (value: unknown): value is Currency => (CURRENCIES as readonly unknown[]).includes(value);
export const CURRENCY_OF: Record<string, Currency> = { ni: 'NIO', gt: 'GTQ', hn: 'HNL', cr: 'CRC', sv: 'USD', pa: 'PAB', mx: 'MXN', bz: 'BZD', us: 'USD', es: 'EUR' };

export const EVERY = ['week', 'fortnight', 'month'] as const;
export type Every = (typeof EVERY)[number];
export const INTEREST = ['none', 'included'] as const;
export type Interest = (typeof INTEREST)[number];

export type Item = { what: string; many: string; each: string };
export type Given = Partial<Record<Exclude<FieldKey, 'items'>, string>> & { items?: readonly Item[] };
/** A paper is one or two sheets, not a ledger. */
export const MOST_ITEMS = 20;
export const MOST_PAYMENTS = 48;
