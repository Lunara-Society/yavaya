import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { getTranslator } from '@/i18n/server';
import { clearTrustedContact, setTrustedContact, trustedContact } from '@/server/domains/roxi/safety';
import { NO_STORE, bearerMember, failure, unauthenticated } from '../fiado/respond';

export const dynamic = 'force-dynamic';

/**
 * "Encuentro seguro": the member's trusted contact (src/server/domains/roxi/safety.ts).
 * GET reads it, POST { name, phone } chooses or changes it, DELETE forgets it. Bearer only,
 * never cached: it is the member's note about someone else.
 */
export async function GET(request: Request) {
  const { t } = await getTranslator();
  const userId = await bearerMember(request);
  if (!userId) return unauthenticated(t);
  try {
    return NextResponse.json({ ok: true, contact: await trustedContact(db(), userId) }, { headers: NO_STORE });
  } catch (error) {
    return failure(t, error);
  }
}

export async function POST(request: Request) {
  const { t } = await getTranslator();
  const userId = await bearerMember(request);
  if (!userId) return unauthenticated(t);
  const body = (await request.json().catch(() => null)) as { name?: unknown; phone?: unknown } | null;
  try {
    const contact = await db().transaction((tx) => setTrustedContact(tx, userId, { name: body?.name, phone: body?.phone }));
    return NextResponse.json({ ok: true, contact }, { headers: NO_STORE });
  } catch (error) {
    return failure(t, error);
  }
}

export async function DELETE(request: Request) {
  const { t } = await getTranslator();
  const userId = await bearerMember(request);
  if (!userId) return unauthenticated(t);
  try {
    await clearTrustedContact(db(), userId);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    return failure(t, error);
  }
}
