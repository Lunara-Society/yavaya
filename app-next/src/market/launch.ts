import { OPENED_ON_KEY } from '../roxi/greeting.ts';

// Timestamps are per profile on this installation. A calendar date from the
// earlier build cannot supply an elapsed time, so start its clock on first play.
export const dayMs = 24 * 60 * 60 * 1000;

export function recentlyOpened(last: string | null, now: number, owner: boolean) {
  const when = Number(last);
  return !owner && Number.isSafeInteger(when) && when > 0 && now >= when && now - when < dayMs;
}

export function launchKey(id?: string) {
  if (!id) return OPENED_ON_KEY;
  return OPENED_ON_KEY + '.member.' + id.replace(/[^a-zA-Z0-9._]/g, c => '-' + c.charCodeAt(0).toString(16) + '-');
}

// /api/roxi/me reserves unlimited for the primary administrator. This flag
// changes the opening movie only. Neither a paid plan nor a name identifies them.
export function ownerFor(body: unknown, id: string): boolean | null {
  const result = body as {yayId?: unknown; roxi?: {unlimited?: unknown}} | null;
  if (!id || result?.yayId !== id || typeof result.roxi?.unlimited !== 'boolean') return null;
  return result.roxi.unlimited;
}

export type Audience = {tag: string; id: string; owner: boolean; checked: number};
export function readAudience(raw: string | null, tag: string | null): Audience | null {
  if (!raw || !tag) return null;
  try {
    const a = JSON.parse(raw);
    return a?.tag === tag && typeof a.id === 'string' && a.id.length > 0 &&
      typeof a.owner === 'boolean' && Number.isSafeInteger(a.checked) ? a : null;
  } catch { return null; }
}
