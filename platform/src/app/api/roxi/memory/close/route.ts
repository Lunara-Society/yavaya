import { db } from '@/server/db/client';
import { sameOrigin } from '@/app/api/go/upload';
import { closePrivate } from '@/server/domains/roxi/memory';
import { member } from '../../shared';

export const dynamic = 'force-dynamic';

/**
 * "Cerrar ahora" on private things. A plain form post and not a server
 * action, on purpose: it loads a new document, so nothing of what was open is
 * left in the page, in its scripts, or in the router's copy behind Back.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const { session } = await member();
  if (session) await closePrivate(db(), session.user.userId);
  return new Response(null, { status: 303, headers: { Location: '/roxi/memory#privado', 'Cache-Control': 'private, no-store' } });
}
