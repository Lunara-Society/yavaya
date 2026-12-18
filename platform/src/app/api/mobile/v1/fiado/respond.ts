import { NextResponse } from 'next/server';
import type { MessageKey, Translator } from '@/i18n';
import { currentSession } from '@/server/auth/context';
import { bearerToken } from '@/server/auth/bearer';
import { errors, toClientError } from '@/server/errors';
import { HTTP } from '../http';
import { money } from '../money';
import type { Balance, FiadoPerson } from '@/server/domains/roxi/fiado';

/**
 * Shared by the libreta del fiado's endpoints. The book is someone's private
 * notes about other people, so it is never cached and only a Bearer session
 * opens it: a cookie never authorises these, so no other site can read or
 * write them through a member's browser.
 */
export const NO_STORE = { 'Cache-Control': 'private, no-store' };

export function failure(t: Translator, error: unknown): NextResponse {
  const client = toClientError(error);
  const status =
    client.code === 'unauthenticated' ? HTTP.unauthorized : client.code === 'not_found' ? HTTP.notFound : client.code === 'internal' ? HTTP.internalError : HTTP.badRequest;
  const params = Object.fromEntries(
    Object.entries(client.details ?? {}).filter((entry): entry is [string, string | number] => typeof entry[1] === 'string' || typeof entry[1] === 'number'),
  );
  return NextResponse.json({ ok: false, code: client.code, message: t(client.messageKey as MessageKey, params) }, { status, headers: NO_STORE });
}

/** The signed-in member's id from the Bearer session, or null. */
export async function bearerMember(request: Request): Promise<string | null> {
  if (bearerToken(request.headers.get('authorization')) === null) return null;
  const session = await currentSession();
  return session?.user.userId ?? null;
}

export const unauthenticated = (t: Translator) => failure(t, errors.unauthenticated());

const CENTS = 100;

/** An amount as the app shows it, formatted here so the app and the website write money the same way. */
export const labelled = (balance: Balance, locale: string) => ({ ...balance, label: money(Math.round(Math.abs(balance.amount) * CENTS), balance.currency, locale) });

export const personView = (person: FiadoPerson, locale: string) => ({ ...person, balances: person.balances.map((balance) => labelled(balance, locale)) });
