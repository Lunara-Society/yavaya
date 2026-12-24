import { NextResponse } from 'next/server';
import { isLocale } from '@/i18n/config';
import { serverEnv } from '@/config/env';
import { readBody } from '@/server/domains/connect/http';
import { isLetter, LETTER_KINDS } from '@/server/domains/roxi/letters/kinds';
import { prepareLetter } from '@/server/domains/roxi/letters/prepare';

/**
 * Roxi's pen (docs/roxi/tools.json, `prepare_paper`): what somebody told her
 * comes in the body and never in the address, because addresses are written
 * down in logs. It is written and forgotten.
 */
const NOTHING_KEPT = { 'Cache-Control': 'no-store' };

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
  if (!isLetter(kind)) return NextResponse.json({ ok: false, error: 'unknown_paper', papers: LETTER_KINDS }, { status: 400, headers: NOTHING_KEPT });
  const base = serverEnv().APP_URL.replace(/\/$/, '');
  return NextResponse.json({ ok: true, ...prepareLetter(kind, rest, typeof language === 'string' && isLocale(language) ? language : 'es', base) }, { headers: NOTHING_KEPT });
}
