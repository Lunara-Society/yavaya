import { AppState } from 'react-native';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import { apiRequest } from '../../../mobile/src/business/api';

/**
 * Counts what people do with the app and what breaks, without knowing who (platform/docs/APP-HEALTH.md).
 * It is added up in memory and sent in one small message when the app goes to the background. The names
 * are the server's list; one it does not know is thrown away there.
 */
export type Count =
  | 'open' | 'hub.open' | 'tool.open' | 'sell.start' | 'sell.done' | 'company.ask' | 'company.asked' | 'company.join' | 'company.joined'
  | 'body.done' | 'alerts.on' | 'share.in' | 'bring.sent' | 'sign_in' | 'report.sent' | 'deal.done' | 'present.made' | 'film.start' | 'film.sent'
  | 'sunrise.up' | 'sunrise.shared';

/** Our own phone check (.github/workflows/phone-check.yml) opens every screen: that is nobody using the app, and it reads what fails on the spot. */
const CHECKING = process.env.EXPO_PUBLIC_CHECK === '1';

const MOST_FAILURES = 20;
let counts: Partial<Record<Count, number>> = {};
let failures: Array<{ message: string; place: string }> = [];

export const count = (name: Count): void => { counts[name] = (counts[name] ?? 0) + 1; };

/** Something broke, or a phone could not do something. `place` is where in the app, never what the member wrote. */
export function failed(error: unknown, place: string): void {
  if (failures.length >= MOST_FAILURES) return;
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  if (CHECKING) console.warn(`[falla] ${place}: ${message}`);
  failures.push({ message, place });
}

const version = (): string => [Constants.expoConfig?.version, Updates.runtimeVersion, Updates.updateId?.slice(0, 8)].filter(Boolean).join('+') || 'dev';

function send(): void {
  if (CHECKING || (Object.keys(counts).length === 0 && failures.length === 0)) return;
  const body = { version: version(), counts, failures };
  counts = {};
  failures = [];
  void apiRequest('/api/mobile/v1/health', { method: 'POST', body });
}

/** Starts counting: once, when the app opens. */
export function watchHealth(): () => void {
  count('open');
  const errors = (globalThis as { ErrorUtils?: { getGlobalHandler: () => (error: unknown, fatal?: boolean) => void; setGlobalHandler: (handler: (error: unknown, fatal?: boolean) => void) => void } }).ErrorUtils;
  const before = errors?.getGlobalHandler();
  errors?.setGlobalHandler((error, fatal) => {
    failed(error, fatal ? 'crash' : 'error');
    // A crash may be the last thing the app does: say it now.
    if (fatal) send();
    before?.(error, fatal);
  });
  const watch = AppState.addEventListener('change', (state) => { if (state === 'background') send(); });
  return () => watch.remove();
}
