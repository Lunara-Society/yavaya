import 'server-only';
import { serverEnv } from '@/config/env';
import { DomainError } from '@/server/errors';
import { seal, unsealAny, usableKey } from './sealed-text';

/**
 * Short private notes a member leaves about themselves or someone else (a
 * phone, a name, where they will be): sealed with ROXI_KEY under a purpose
 * of their own, so a text sealed for one feature never opens in another.
 */
const key = () => usableKey(serverEnv().ROXI_KEY);

/** Whether anything private can be kept here at all. */
export const canSealPrivate = (): boolean => key() !== null;

/** Seals a text. Without a key nothing private may be stored, so it refuses with the caller's own words. */
export function sealPrivate(purpose: string, text: string, unavailableKey: string): string {
  const current = key();
  if (!current) throw new DomainError('integration_unconfigured', unavailableKey);
  return seal(current, purpose, text);
}

/** Opens a text, with the previous key too while a rotation is under way; null when it cannot be read. */
export function openPrivate(purpose: string, sealed: string | null): string | null {
  if (!sealed) return null;
  try {
    return unsealAny([key(), usableKey(serverEnv().ROXI_KEY_PREVIOUS)], purpose, sealed);
  } catch {
    return null;
  }
}
