import { z } from 'zod';
import { LISTING_CATEGORIES } from '@/server/domains/mercadito/rules';
import { DomainError } from '@/server/errors';
import { quoteMinor } from '@/shared/trade-amount';

export const DAY = 86_400_000;
export const currencies = ['NIO', 'USD', 'CRC', 'GTQ', 'HNL', 'PAB', 'BZD', 'MXN'] as const;
export const id = z.string().uuid();
const plain = (max: number, min = 0) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .transform((v) => v.replace(/\s+/g, ' '));
const amount = z.string().trim().max(18).transform(quoteMinor).pipe(z.number().int().positive());
const request = z.object({
  action: z.literal('publish'),
  id,
  title: plain(84, 4),
  details: plain(380).default(''),
  category: z.enum(LISTING_CATEGORIES),
  locationId: id,
  days: z.number().int().min(1).max(30),
  budget: z.union([z.literal(''), amount]).optional(),
  currency: z.enum(currencies),
});
const line = z
  .object({
    kind: z.enum(['product', 'material', 'labor']),
    name: plain(85, 2),
    quantity: z.number().int().min(1).max(9999),
    price: amount,
  })
  .transform(({ name, kind, quantity, price }) => ({ name, kind, quantity, unitMinor: price }));
const quote = z.object({
  action: z.literal('quote'),
  id,
  requestId: id.optional(),
  revision: z.number().int().positive().optional(),
  title: plain(84, 3),
  description: plain(650).default(''),
  currency: z.enum(currencies),
  lines: z.array(line).min(1).max(20),
  delivery: z.iso.date(),
  days: z.number().int().min(1).max(30),
  removePhotos: z.boolean().optional(),
});
export const decision = z.object({
  action: z.enum(['accept', 'decline', 'negotiate', 'withdraw', 'schedule', 'deliver', 'confirm']),
  id,
  revision: z.number().int().positive(),
  token: z.string().max(512).optional(),
  feedback: plain(350).optional(),
  when: z.iso.datetime().optional(),
});
const schema = z.union([request, quote, decision, z.object({ action: z.literal('close'), id })]);
export type Input = z.infer<typeof schema>;
export type Decision = z.infer<typeof decision>;
export function fail(
  key: 'invalid' | 'contact' | 'stale' | 'expired' | 'date' | 'limit' | 'access' | 'photos' | 'seller' | 'total' | 'town',
): never {
  throw new DomainError(key === 'access' ? 'forbidden' : key === 'stale' ? 'conflict' : 'validation_failed', 'trade.' + key);
}
export function parseCommand(raw: unknown): Input {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) fail('invalid');
  const p = parsed.data;
  if (p.action === 'publish' || p.action === 'quote' || (p.action === 'negotiate' && p.feedback)) {
    const text =
      p.action === 'publish'
        ? [p.title, p.details]
        : p.action === 'quote'
          ? [p.title, p.description, ...p.lines.map((l) => l.name)]
          : [p.feedback!];
    if (text.some((s) => /@|https?:|www[.]|wa[.]me|(?:\d[\s().+-]*){8}/i.test(s.normalize('NFKC')))) fail('contact');
  }
  if (p.action === 'negotiate' && (!p.feedback || p.feedback.length < 3)) fail('invalid');
  return p;
}
export const dayInManagua = (now: Date) => new Date(now.getTime() - 6 * 3600_000).toISOString().slice(0, 10);
export function terms(p: Extract<Input, { action: 'quote' }>, now: Date) {
  const totalMinor = p.lines.reduce((n, line) => n + line.quantity * line.unitMinor, 0);
  if (!Number.isSafeInteger(totalMinor) || totalMinor > 99_999_999_999) fail('total');
  if (p.delivery < dayInManagua(now) || p.delivery > dayInManagua(new Date(now.getTime() + 366 * DAY))) fail('date');
  const deliveryEnd = Date.parse(p.delivery + 'T00:00:00-06:00') + DAY;
  return {
    title: p.title,
    description: p.description,
    lines: p.lines,
    totalMinor,
    currency: p.currency,
    delivery: p.delivery,
    expiresAt: new Date(Math.min(now.getTime() + p.days * DAY, deliveryEnd)),
  };
}
