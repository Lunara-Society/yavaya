import 'server-only';
import { eq } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { roxiTrustedContacts } from '@/server/db/schema';
import { serverEnv } from '@/config/env';
import { DomainError, errors } from '@/server/errors';
import { seal, unsealAny, usableKey } from '@/server/security/sealed-text';
import { memberPhonePrefix, normalizePhone } from './fiado';

/**
 * "Encuentro seguro" (docs/roxi/ROADMAP.md, item 4): before meeting someone
 * from Mercadito, the member tells one person they trust when and where.
 *
 * Yavaya keeps only who that person is, sealed, so the member does not type
 * them again each time. The plan itself (when, where, with whom) is never
 * sent to the server: the app writes it into the member's own WhatsApp
 * message, and the member presses send. Places are the member's words, with
 * advice about what kind of place is safe; Yavaya names no place it has not
 * checked.
 */

const PURPOSE = 'roxi.safety';
const NAME_MAX = 60;

/**
 * Control characters, which have no place in a name. Matches a tab or a newline; never matches
 * "Mamá". Try it: https://regex101.com/?regex=%5B%5Cu0000-%5Cu001f%5Cu007f%5D%2B&flags=g
 */
const CONTROL = /[\u0000-\u001f\u007f]+/g;

/**
 * Runs of whitespace, folded to one space. Matches the gap in "Tía   Marta"; never matches
 * "Marta". Try it: https://regex101.com/?regex=%5Cs%2B&flags=g
 */
const SPACES = /\s+/g;

function key(): string | null {
  return usableKey(serverEnv().ROXI_KEY);
}

function sealText(text: string): string {
  const current = key();
  if (!current) throw new DomainError('integration_unconfigured', 'roxi.memory.error.unavailable');
  return seal(current, PURPOSE, text);
}

function openText(sealed: string): string {
  try {
    return unsealAny([key(), usableKey(serverEnv().ROXI_KEY_PREVIOUS)], PURPOSE, sealed);
  } catch {
    return '';
  }
}

export type TrustedContact = { name: string; phone: string };

/** The member's trusted contact, or null when they have not chosen one (or it can no longer be read). */
export async function trustedContact(executor: Executor, userId: string): Promise<TrustedContact | null> {
  const [row] = await executor.select().from(roxiTrustedContacts).where(eq(roxiTrustedContacts.userId, userId)).limit(1);
  if (!row) return null;
  const name = openText(row.nameSealed);
  const phone = openText(row.phoneSealed);
  return name && phone ? { name, phone } : null;
}

/** Choose or change the trusted contact. A phone is required: the whole point is that the member can write to them. */
export async function setTrustedContact(executor: Executor, userId: string, input: { name: unknown; phone: unknown }): Promise<TrustedContact> {
  const name = typeof input.name === 'string' ? input.name.replace(CONTROL, ' ').replace(SPACES, ' ').trim().slice(0, NAME_MAX) : '';
  if (!name) throw errors.validation('roxi.safety.error.name');
  const phone = normalizePhone(input.phone, await memberPhonePrefix(executor, userId));
  if (!phone) throw errors.validation('roxi.safety.error.phone');
  const values = { nameSealed: sealText(name), phoneSealed: sealText(phone), updatedAt: new Date() };
  await executor
    .insert(roxiTrustedContacts)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: roxiTrustedContacts.userId, set: values });
  return { name, phone };
}

export async function clearTrustedContact(executor: Executor, userId: string): Promise<void> {
  await executor.delete(roxiTrustedContacts).where(eq(roxiTrustedContacts.userId, userId));
}
