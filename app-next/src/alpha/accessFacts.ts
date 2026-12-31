export const ALPHA_CHANNEL = 'alpha-access';
export type AlphaState = 'checking' | 'sign_in' | 'allowed' | 'denied' | 'offline';

/** The alpha channel is native build configuration; the build flag also
 * protects the embedded bundle when the update subsystem is unavailable. */
export function needsAlphaAccess(channel: string | null, configured: boolean): boolean {
  return channel === ALPHA_CHANNEL || configured;
}

/** An explicit, valid server answer is the only permission to enter. */
export function alphaResult(status: number, body: unknown): AlphaState {
  if (status === 401) return 'sign_in';
  if (status === 403) return 'denied';
  if (status === 200 && typeof body === 'object' && body !== null &&
    'allowed' in body && body.allowed === true) return 'allowed';
  return 'offline';
}
