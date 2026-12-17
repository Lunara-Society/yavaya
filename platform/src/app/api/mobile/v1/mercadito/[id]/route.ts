import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { getTranslator } from '@/i18n/server';
import type { MessageKey } from '@/i18n';
import { currentSession } from '@/server/auth/context';
import { hasPermission } from '@/server/domains/access/authorize';
import { getListing } from '@/server/domains/mercadito/service';
import { siteUrl } from '@/server/seo';
import { HTTP } from '../../http';
import { appListing, visibleTo, type Viewer } from '../view';

export const dynamic = 'force-dynamic';

/**
 * A listing id: a UUID in its usual 8-4-4-4-12 hex form, any case. Matches
 * "0f8fad5b-d9cb-469f-a165-70867728950e"; rejects "0f8fad5b" and "../admin".
 * Try it: https://regex101.com/?regex=%5E%5B0-9a-f%5D%7B8%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B12%7D%24&flags=i
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One listing for the app's own listing screen (read only). The app sends its session as a
 * Bearer header, which currentSession() reads; signed out works too, as on the website.
 * A listing the viewer may not see answers 404, exactly like the page, so its existence is not leaked.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const noStore = { 'Cache-Control': 'private, no-store' };
  const notFound = () => NextResponse.json({ error: 'not_found' }, { status: HTTP.notFound, headers: noStore });
  if (!UUID.test(id)) return notFound();

  const { t, locale } = await getTranslator();
  const listing = await getListing(db(), id, locale);
  if (!listing) return notFound();

  const session = await currentSession();
  const userId = session?.user.userId ?? null;
  const viewer: Viewer = { userId, canModerate: userId ? await hasPermission(db(), userId, 'listings.moderate') : false };
  if (!visibleTo(listing, viewer)) return notFound();

  const body = appListing(listing, viewer, siteUrl(), locale, {
    category: t(`mercadito.category.${listing.category}` as MessageKey),
    condition: t(`mercadito.condition.${listing.condition}` as MessageKey),
    contactMessage: (title, url) => t('mercadito.listing.contact_message', { title, url }),
  });
  return NextResponse.json(body, { headers: noStore });
}
