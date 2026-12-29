import { OPENED_ON_KEY } from '../roxi/greeting.ts';

// Keep existing timestamps across film updates. Midnight does not reset either clock.
const hourMs = 60 * 60 * 1000;
function within(when: number, now: number, interval: number) {
  return Number.isSafeInteger(when) && when > 0 && now >= when && now - when < interval;
}

export function recentlyOpened(last: string | null, now: number, owner: boolean) {
  return !owner && within(Number(last), now, 12 * hourMs);
}

// Revalidate the signed-in account independently of how often the film plays.
export function audienceFresh(checked: number, now: number) {
  return within(checked, now, 24 * hourMs);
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
