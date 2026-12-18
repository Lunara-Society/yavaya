import { db } from '@/server/db/client';
import { getTranslator } from '@/i18n/server';
import { screenDistrict, screenReel } from '@/server/domains/mirador/screen';
import { guard, json, refusal } from '../shared';

export const dynamic = 'force-dynamic';

/**
 * A place code as the site writes them: lowercase letters, digits, dots, underscores and dashes,
 * 2 to 80 long. Matches "ca.ni.mn.managua"; rejects "Managua!" and "' or 1=1".
 * Try it: https://regex101.com/?regex=%5E%5Ba-z0-9._-%5D%7B2%2C80%7D%24
 */
const PLACE_CODE = /^[a-z0-9._-]{2,80}$/;

/**
 * What the home page's screen plays (src/server/domains/mirador/screen.ts):
 * GET ?district=<key>&place=<code>. Both optional. For a district, its film
 * first and then members' videos about it; otherwise members' videos, nearest
 * first, then the films. Each member's video carries its one button.
 *
 * Mirador's own switch applies: while Mirador is closed this answers 404, as
 * its other routes do. Never cached: a signed-in member's buttons carry
 * WhatsApp links a visitor does not get. Media paths are relative to the site.
 */
export async function GET(request: Request) {
  const who = await guard(request, { write: false });
  if ('response' in who) return who.response;
  const url = new URL(request.url);
  const asked = url.searchParams.get('district');
  const district = screenDistrict(asked);
  if (asked && !district) return json({ ok: false, error: 'error.validation_failed' }, 400);
  const placeParam = url.searchParams.get('place');
  const placeCode = placeParam && PLACE_CODE.test(placeParam) ? placeParam : null;
  const { locale, t } = await getTranslator();
  try {
    const items = await screenReel(db(), { district, viewer: { userId: who.userId, placeCode, language: locale }, t });
    return json({ ok: true, district, items });
  } catch (error) {
    return refusal(error, 'mirador.screen');
  }
}
