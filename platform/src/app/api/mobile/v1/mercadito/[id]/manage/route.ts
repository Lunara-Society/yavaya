import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { getTranslator } from '@/i18n/server';
import type { MessageKey } from '@/i18n';
import { currentSession, requestContext, userAgentHash } from '@/server/auth/context';
import { bearerToken } from '@/server/auth/bearer';
import { errors, toClientError } from '@/server/errors';
import { closeListing, renewListing, setReserved } from '@/server/domains/mercadito/service';
import { HTTP } from '../../../http';
import type { OwnAction } from '../../mine/view';

export const dynamic = 'force-dynamic';

/**
 * A listing or purchase id: a UUID in its usual 8-4-4-4-12 hex form, any case. Matches
 * "0f8fad5b-d9cb-469f-a165-70867728950e"; rejects "0f8fad5b" and "../admin".
 * Try it: https://regex101.com/?regex=%5E%5B0-9a-f%5D%7B8%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B12%7D%24&flags=i
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ACTIONS: readonly OwnAction[] = ['sold', 'reserve', 'unreserve', 'withdraw', 'renew'];

/**
 * The seller acts on their own listing from the app: the website's seller actions
 * (src/app/mercadito/actions.ts), through the same domain functions, so ownership, allowed
 * transitions, token charges and the audit record are exactly the website's. Bearer only: a
 * cookie never authorises this, so no other site can submit it.
 *
 * "renew" costs tokens; the app names the price before the member confirms, and sends a
 * purchaseId it chose, so a retried tap is charged once.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { t } = await getTranslator();
  const noStore = { 'Cache-Control': 'private, no-store' };
  const fail = (error: unknown, status: number = HTTP.badRequest) => {
    const client = toClientError(error);
    return NextResponse.json(
      { ok: false, code: client.code, message: t(client.messageKey as MessageKey, stringParams(client.details)) },
      { status, headers: noStore },
    );
  };

  if (bearerToken(request.headers.get('authorization')) === null) return fail(errors.unauthenticated(), HTTP.unauthorized);
  const session = await currentSession();
  if (!session) return fail(errors.unauthenticated(), HTTP.unauthorized);

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { action?: unknown; purchaseId?: unknown } | null;
  const action = ACTIONS.find((known) => known === body?.action);
  if (!UUID.test(id) || !action) return fail(errors.validation('error.validation_failed'));
  const purchaseId = typeof body?.purchaseId === 'string' ? body.purchaseId : '';
  if (action === 'renew' && !UUID.test(purchaseId)) return fail(errors.validation('error.validation_failed'));

  const context = await requestContext();
  const audit = { ipHash: context.addressHash, userAgentHash: await userAgentHash() };
  const sellerUserId = session.user.userId;
  try {
    await db().transaction(async (tx) => {
      if (action === 'sold' || action === 'withdraw') {
        await closeListing(tx, { listingId: id, sellerUserId, outcome: action === 'sold' ? 'sold' : 'withdrawn', audit });
      } else if (action === 'reserve' || action === 'unreserve') {
        await setReserved(tx, { listingId: id, sellerUserId, reserved: action === 'reserve', audit });
      } else {
        await renewListing(tx, { listingId: id, sellerUserId, purchaseId, audit });
      }
    });
  } catch (error) {
    const client = toClientError(error);
    if (client.code === 'internal') return fail(error, HTTP.internalError);
    return fail(error, client.code === 'not_found' ? HTTP.notFound : HTTP.badRequest);
  }
  return NextResponse.json({ ok: true }, { headers: noStore });
}

function stringParams(details: Record<string, unknown> | undefined): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(details ?? {}).filter((entry): entry is [string, string | number] => typeof entry[1] === 'string' || typeof entry[1] === 'number'),
  );
}
