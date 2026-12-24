import { NextResponse } from 'next/server';
import { isLocale } from '@/i18n/config';
import { readBody } from '@/server/domains/connect/http';
import { answerSum } from '@/server/domains/roxi/guides/sum-answer';
import { SUMS, type SumKind } from '@/server/domains/roxi/guides/sum-kinds';

/**
 * Roxi's calculator, for Roxi herself (docs/roxi/tools.json, `work_out`): a
 * language model is a poor one, and people act on these numbers. What
 * somebody earns comes in the body and never in the address, because
 * addresses are written down in logs. It is worked out and forgotten.
 */
const NOTHING_KEPT = { 'Cache-Control': 'no-store' };
const isSum = (value: unknown): value is SumKind => (SUMS as readonly unknown[]).includes(value);

export async function POST(request: Request): Promise<NextResponse> {
  const text = await readBody(request);
  if (text === null) return NextResponse.json({ ok: false, error: 'too_large' }, { status: 413, headers: NOTHING_KEPT });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ ok: false, error: 'not_json' }, { status: 400, headers: NOTHING_KEPT });
  }
  const { kind, language, ...rest } = (typeof body === 'object' && body !== null && !Array.isArray(body) ? body : {}) as Record<string, unknown>;
  if (!isSum(kind)) return NextResponse.json({ ok: false, error: 'unknown_sum', sums: SUMS }, { status: 400, headers: NOTHING_KEPT });
  const given = Object.fromEntries(Object.entries(rest).filter(([, value]) => typeof value === 'string' || typeof value === 'number').map(([key, value]) => [key, String(value)]));
  const sum = answerSum(kind, given, typeof language === 'string' && isLocale(language) ? language : 'es');
  // Said as an answer and not as a failure: the tool worked, and what is missing has to be asked.
  if (!sum) return NextResponse.json({ ok: false, error: 'missing_or_impossible', then: 'Ask for what is missing, one thing at a time. Dates as YYYY-MM-DD. Do not work it out yourself.' }, { headers: NOTHING_KEPT });
  return NextResponse.json({ ok: true, ...sum }, { headers: NOTHING_KEPT });
}
