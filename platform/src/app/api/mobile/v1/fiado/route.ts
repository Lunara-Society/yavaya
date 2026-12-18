import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { getTranslator } from '@/i18n/server';
import { addPerson, fiadoBook } from '@/server/domains/roxi/fiado';
import { NO_STORE, bearerMember, failure, labelled, personView, unauthenticated } from './respond';

export const dynamic = 'force-dynamic';

/** The member's libreta del fiado: everyone in it and what each owes (src/server/domains/roxi/fiado.ts). */
export async function GET(request: Request) {
  const { locale, t } = await getTranslator();
  const userId = await bearerMember(request);
  if (!userId) return unauthenticated(t);
  try {
    const book = await fiadoBook(db(), userId);
    return NextResponse.json(
      { ok: true, currency: book.currency, owed: book.owed.map((balance) => labelled(balance, locale)), people: book.people.map((person) => personView(person, locale)) },
      { headers: NO_STORE },
    );
  } catch (error) {
    return failure(t, error);
  }
}

/** A new person in the book: { name, phone? }. */
export async function POST(request: Request) {
  const { t } = await getTranslator();
  const userId = await bearerMember(request);
  if (!userId) return unauthenticated(t);
  const body = (await request.json().catch(() => null)) as { name?: unknown; phone?: unknown } | null;
  try {
    const { id } = await db().transaction((tx) => addPerson(tx, userId, { name: body?.name, phone: body?.phone }));
    return NextResponse.json({ ok: true, id }, { headers: NO_STORE });
  } catch (error) {
    return failure(t, error);
  }
}
