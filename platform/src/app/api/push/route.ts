import { getTranslator } from '@/i18n/server';
import { sameOrigin } from '@/app/api/go/upload';
import { currentSession } from '@/server/auth/context';
import { db } from '@/server/db/client';
import { answerAlert, forgetPhone, publicKey, ringsHere, savePhone } from '@/server/domains/alerts/service';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { answerNear } from '@/server/domains/near/service';
import { json } from '../roxi/shared';

export const dynamic = 'force-dynamic';
/** A notice's id. Matches "0f8fad5b-d9cb-469f-a165-70867728950e"; rejects "0f8fad5b". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%5B0-9a-f%5D%7B8%7D%28-%5B0-9a-f%5D%7B4%7D%29%7B3%7D-%5B0-9a-f%5D%7B12%7D%24 */
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** What a browser needs before it asks its person for permission to ring (docs/ALERTS.md). Without an account there is nobody to ring. */
export async function GET() {
  const session = await currentSession();
  if (!session) return json({ ok: false, error: 'signed_out' }, 401);
  const key = await publicKey(db());
  return key ? json({ ok: true, key }) : json({ ok: false, error: 'not_available' });
}

/** Body: { do: 'save', phone } | { do: 'here' | 'forget', endpoint } | { do: 'later' | 'done', id } | { do: 'arrived' | 'more' | 'well' }. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ ok: false }, 403);
  const session = await currentSession();
  if (!session) return json({ ok: false, error: 'signed_out' }, 401);
  const { userId } = session.user;
  if (!(await consumeRateLimit(db(), RATE_LIMITS.alerts, `user:${userId}`)).allowed) return json({ ok: false, error: 'too_many' }, 429);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.slice(0, 1000) : '';
  switch (body?.do) {
    case 'save': {
      const { locale } = await getTranslator();
      const saved = await savePhone(db(), { userId, sessionId: session.sessionId }, body.phone, locale, { quiet: body.quiet === true });
      return json({ ok: saved !== 'refused', rang: saved === 'rang' }, saved === 'refused' ? 400 : 200);
    }
    case 'here': return json({ ok: true, here: endpoint ? await ringsHere(db(), userId, endpoint) : false });
    case 'forget': if (endpoint) await forgetPhone(db(), userId, endpoint); return json({ ok: true });
    case 'later': case 'done': {
      const did = typeof body.id === 'string' && ID.test(body.id) && await answerAlert(db(), userId, body.id, body.do);
      return json({ ok: did }, did ? 200 : 404);
    }
    // "Ya llegué", "30 minutos más" and "Estoy bien", pressed on the notice.
    case 'arrived': case 'more': case 'well': {
      const did = await answerNear(db(), userId, body.do);
      return json({ ok: did }, did ? 200 : 404);
    }
    default: return json({ ok: false }, 400);
  }
}
