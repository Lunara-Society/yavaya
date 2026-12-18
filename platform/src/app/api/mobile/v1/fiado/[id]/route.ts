import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { getTranslator } from '@/i18n/server';
import { errors } from '@/server/errors';
import { fiadoPerson, forgetPerson, recordFiado, voidFiado } from '@/server/domains/roxi/fiado';
import { NO_STORE, bearerMember, failure, labelled, personView, unauthenticated } from '../respond';

export const dynamic = 'force-dynamic';

/** One person's page in the libreta del fiado: what they owe and their history. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { locale, t } = await getTranslator();
  const userId = await bearerMember(request);
  if (!userId) return unauthenticated(t);
  const { id } = await params;
  try {
    const page = await fiadoPerson(db(), userId, id);
    return NextResponse.json(
      { ok: true, person: personView(page.person, locale), lines: page.lines.map((line) => ({ ...line, label: labelled(line, locale).label })) },
      { headers: NO_STORE },
    );
  } catch (error) {
    return failure(t, error);
  }
}

type Body = { action?: unknown; amount?: unknown; note?: unknown; entryId?: unknown };

/**
 * What the member does on a person's page:
 *   { action: "owed", amount, note?, entryId }  — they took something on credit
 *   { action: "paid", amount, note?, entryId }  — they paid some or all of it
 *   { action: "void", entryId }                 — that line was a mistake
 *   { action: "forget" }                        — remove them from the book
 * entryId is chosen by the app for the tap, so a retried request records once.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { t } = await getTranslator();
  const userId = await bearerMember(request);
  if (!userId) return unauthenticated(t);
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Body | null;
  const entryId = typeof body?.entryId === 'string' ? body.entryId : '';
  try {
    if (body?.action === 'owed' || body?.action === 'paid') {
      const kind = body.action === 'owed' ? 'owed_to_me' : 'paid_to_me';
      const entry = await db().transaction((tx) => recordFiado(tx, userId, { personId: id, kind, amount: body.amount, note: body.note, entryId }));
      return NextResponse.json({ ok: true, entry }, { headers: NO_STORE });
    }
    if (body?.action === 'void') {
      await db().transaction((tx) => voidFiado(tx, userId, { personId: id, entryId }));
      return NextResponse.json({ ok: true }, { headers: NO_STORE });
    }
    if (body?.action === 'forget') {
      await db().transaction((tx) => forgetPerson(tx, userId, id));
      return NextResponse.json({ ok: true }, { headers: NO_STORE });
    }
    return failure(t, errors.validation('error.validation_failed'));
  } catch (error) {
    return failure(t, error);
  }
}
