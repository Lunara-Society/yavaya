import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { alphaResult, needsAlphaAccess, type AlphaState } from './accessFacts';

const CHECK_TIMEOUT_MS = 5_000;
export const alphaEnabled = (): boolean => needsAlphaAccess(
  Updates.channel, Constants.expoConfig?.extra?.alphaAccess === true,
);

/** Uses the exact captured session (not the mutable shared API token). */
export async function checkAlpha(token: string, request = new AbortController()): Promise<AlphaState> {
  const deadline = setTimeout(() => request.abort(), CHECK_TIMEOUT_MS);
  try {
    const response = await fetch(`${SERVER_URL}/api/mobile/v1/alpha/access`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
      signal: request.signal,
    });
    return alphaResult(response.status, await response.json().catch(() => null));
  } catch {
    return 'offline';
  } finally {
    clearTimeout(deadline);
  }
}
