import { sameOrigin } from '@/app/api/go/upload';
import { db } from '@/server/db/client';
import { itemsAvailable } from '@/server/domains/roxi/items';
import { keepList, memberList } from '@/server/domains/roxi/list';
import { readList } from '@/server/domains/roxi/writing/list';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { json, member } from '../shared';

export const dynamic = 'force-dynamic';

/** A member's shopping list, for the page (docs/roxi/LIST.md). Whoever has no account keeps theirs on the telephone, and nothing comes here. */
export async function GET() {
  const { session } = await member();
  if (!session) return json({ ok: false, error: 'signed_out' }, 401);
  return json({ ok: true, ...(await memberList(db(), session.user.userId)) });
}

/** Body: { list, version }: the whole list as it is on their telephone, and which one it began from. */
export async function PUT(request: Request) {
  if (!sameOrigin(request)) return json({ ok: false }, 403);
  const { session } = await member();
  if (!session) return json({ ok: false, error: 'signed_out' }, 401);
  if (!(await consumeRateLimit(db(), RATE_LIMITS.roxiWrite, `user:${session.user.userId}`)).allowed) return json({ ok: false, error: 'too_many' }, 429);
  if (!itemsAvailable()) return json({ ok: false, error: 'not_available' });
  const body = (await request.json().catch(() => null)) as { list?: unknown; version?: unknown } | null;
  if (!body?.list) return json({ ok: false }, 400);
  const list = readList(body.list);
  return json({ ok: true, ...(await keepList(db(), session.user.userId, () => list, typeof body.version === 'number' ? body.version : -1)) });
}
