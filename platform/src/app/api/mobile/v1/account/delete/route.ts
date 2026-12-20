import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { getTranslator } from '@/i18n/server';
import { errors } from '@/server/errors';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { discardStored } from '@/server/domains/media/service';
import { NO_STORE, bearerMember, failure, unauthenticated } from '../../fiado/respond';

export const dynamic = 'force-dynamic';

/**
 * The in-app half of account deletion (Google Play). Bearer only, so no other site can trigger
 * it through a member's browser. The app sends { confirm: true } after the member confirmed on
 * screen. Every session ends with the account, so the app signs out afterwards.
 */
export async function POST(request: Request) {
  const { t } = await getTranslator();
  const userId = await bearerMember(request);
  if (!userId) return unauthenticated(t);
  const body = (await request.json().catch(() => null)) as { confirm?: unknown } | null;
  try {
    if (body?.confirm !== true) throw errors.validation('account.delete.must_confirm');
    const keys = await db().transaction((tx) => deleteOwnAccount(tx, { userId }));
    await discardStored(keys.map((storageKey) => ({ storageKey }))).catch(() => undefined);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    return failure(t, error);
  }
}
