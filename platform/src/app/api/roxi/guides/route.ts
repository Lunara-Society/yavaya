import { NextResponse } from 'next/server';
import { isLocale } from '@/i18n/config';
import { findGuides, guideForRoxi } from '@/server/domains/roxi/guides/answer';
import { HINT, isGuide } from '@/server/domains/roxi/guides/library';

/**
 * Roxi's shelf, for Roxi herself. ElevenLabs asks it in the middle of a
 * conversation (docs/roxi/tools.json, `open_guide`), so a new guide reaches
 * the website, the app and WhatsApp the day it is published, without a new
 * version of anything.
 *
 * Open to everybody, as the pages with the same words are: nothing here is
 * about a person, nothing is read from the database, and nothing is kept.
 */
const SHELF = { 'Cache-Control': 'public, max-age=300' };
const COUNTRY = 2;

export function GET(request: Request): NextResponse {
  const { searchParams } = new URL(request.url);
  const asked = searchParams.get('guide') ?? '';
  const language = searchParams.get('language') ?? '';
  const locale = isLocale(language) ? language : 'es';
  const country = (searchParams.get('country') ?? '').toLowerCase().slice(0, COUNTRY) || undefined;
  const ids = isGuide(asked) ? [asked] : findGuides(searchParams.get('need') ?? asked, 3, HINT).map(({ id }) => id);
  if (ids.length === 0) return NextResponse.json({ ok: false, error: 'no_guide_fits', then: 'Help with what you know, within your rules, and say what you are not sure of.' }, { headers: SHELF });
  return NextResponse.json({ ok: true, ...guideForRoxi(ids[0]!, country, locale), ...(ids.length > 1 ? { others: ids.slice(1) } : {}) }, { headers: SHELF });
}
