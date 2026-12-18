import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { createTranslator } from '@/i18n';
import { DEFAULT_LOCALE, isLocale } from '@/i18n/config';
import { siteUrl } from '@/server/seo';
import { formatPrice, intlLocale } from '@/ui/mercadito/format';
import { roundupText, weeklyRoundup } from '@/server/domains/discovery/roundup';

export const dynamic = 'force-dynamic';

/** Ten minutes: a weekly post does not need fresher numbers, and a burst of reads costs one query. */
const CACHE_SECONDS = 600;

/**
 * The week's roundup, "Lo nuevo en Yavaya", ready to post.
 *
 * Public, because everything in it is already public: the home page's
 * district counts and its recent opportunities. It reads and posts nothing
 * itself; whoever posts it (a scheduled job the owner approved, or the owner
 * by hand) takes `text`. The language is chosen with ?locale=, not by the
 * caller's browser, so a scheduled job gets the same language every week.
 */
export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get('locale') ?? DEFAULT_LOCALE;
  const locale = isLocale(asked) ? asked : DEFAULT_LOCALE;
  const roundup = await weeklyRoundup(db(), { locale });
  const text = roundupText(roundup, {
    t: createTranslator(locale),
    locale: intlLocale(locale),
    baseUrl: siteUrl(),
    money: (minor, currency) => formatPrice(minor, currency, locale),
  });

  return NextResponse.json(
    {
      from: roundup.from.toISOString(),
      to: roundup.to.toISOString(),
      total: roundup.total,
      districts: roundup.districts,
      newest: roundup.newest.map((item) => ({ kind: item.kind, title: item.title, href: item.href, place: item.placeName, at: item.at.toISOString() })),
      text,
    },
    { headers: { 'Cache-Control': `public, max-age=${CACHE_SECONDS}` } },
  );
}
