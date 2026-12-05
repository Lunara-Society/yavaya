/* eslint-disable ts-patterns/no-magic-numbers -- the PERCEPTION table names its one limit */
import { civilizationById } from '../../civilizations/registry.ts';
import type { CivEvent } from '../../civilizations/events.ts';

/**
 * Roxi Core, perception (Omnis IV): what the member was doing, told to Roxi's
 * voice the moment she goes live, so she starts where they are instead of
 * asking. It describes the app only: the civilization they were in or looking
 * at, and (only if they allow memory on this phone) their last searches. It
 * holds nothing else about them. Pure, so it is tested.
 */
export const PERCEPTION = {
  /** How many recent searches she is told at most. */
  searches: 3,
} as const;

export function contextLine(events: readonly CivEvent[], searches: readonly string[]): string | null {
  // The newest open or focus says where the member is.
  const last = [...events].reverse().find((e) => e.type === 'open' || e.type === 'focus');
  const where = last && (last.type === 'open' || last.type === 'focus') ? civilizationById(last.id)?.name : undefined;
  const recent = searches.slice(0, PERCEPTION.searches);
  const parts = [
    where ? `El miembro estaba en ${where}.` : '',
    recent.length ? `Sus últimas búsquedas en la app: ${recent.join(', ')}.` : '',
  ].filter(Boolean);
  if (!parts.length) return null;
  return `Contexto de la app (no lo leas en voz alta; úsalo solo si ayuda): ${parts.join(' ')}`;
}
