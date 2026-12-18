import { db } from '@/server/db/client';
import { getTranslator } from '@/i18n/server';
import { roxiPriceCheck } from '@/server/domains/roxi/service';
import { json, member } from '../shared';

export const dynamic = 'force-dynamic';

/** Roxi's fair-price check for the member: what similar listings near a place ask (read only). */
export async function GET(request: Request) {
  const { session, limited } = await member({ lookup: true });
  if (!session) return json({ error: 'signed_out' }, 401);
  if (limited) return json({ error: 'too_many' }, 429);
  const url = new URL(request.url);
  const field = (name: string) => url.searchParams.get(name)?.slice(0, 80) || undefined;
  const { locale } = await getTranslator();
  return json(await roxiPriceCheck(db(), { locale, query: field('q'), category: field('category'), place: field('place') }));
}
