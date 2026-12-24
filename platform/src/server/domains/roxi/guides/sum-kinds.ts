/** The sums Roxi is never to do in her head (sums.ts, pay.ts). */
export const SUMS = ['year_end_pay', 'leaving_job', 'saving', 'loan', 'price', 'split', 'cheaper', 'power', 'days'] as const;
export type SumKind = (typeof SUMS)[number];
