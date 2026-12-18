import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { getTranslator } from '@/i18n/server';
import type { MessageKey } from '@/i18n';
import { currentSession } from '@/server/auth/context';
import { bearerToken } from '@/server/auth/bearer';
import { renewalRules, sellerListings } from '@/server/domains/mercadito/service';
import { siteUrl } from '@/server/seo';
import { HTTP } from '../../http';
import { ownListing } from './view';

export const dynamic = 'force-dynamic';

/**
 * "Mis anuncios" in the app: every listing of the signed-in seller, newest first, with what
 * each may still become. The same list as the website's /mercadito/mine, from the same
 * domain function. Only the app's Bearer session is read here (no cookie), so another site
 * cannot ask for it on a member's behalf.
 */
export async function GET(request: Request) {
  const noStore = { 'Cache-Control': 'private, no-store' };
  if (bearerToken(request.headers.get('authorization')) === null) {
    return NextResponse.json({ error: 'unauthorized' }, { status: HTTP.unauthorized, headers: noStore });
  }
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: HTTP.unauthorized, headers: noStore });

  const { t, locale } = await getTranslator();
  const [cards, rules] = await Promise.all([sellerListings(db(), session.user.userId, locale), renewalRules(db())]);
  const now = new Date();
  const base = siteUrl();
  const items = cards.map((card) =>
    ownListing(card, rules, now, base, locale, t(`mercadito.status.${card.status}` as MessageKey)),
  );
  return NextResponse.json({ items, renew: { cost: rules.cost, cooldownHours: rules.cooldownHours } }, { headers: noStore });
}
