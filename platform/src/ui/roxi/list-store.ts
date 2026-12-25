import { NO_LIST, readList, type List } from '@/server/domains/roxi/writing/list';

/**
 * The shopping list on this telephone (docs/roxi/LIST.md). It is here first, so that it opens and can be crossed out without
 * signal. `version`: which one of the member's it began from; without it, it is of somebody without an account.
 * `waiting`: changed here and not told to the server yet. `who`: a mark of the member it is of, because a telephone is often of
 * the whole family: whoever signs in after them, or opens it without an account, does not see it nor write on it.
 */
export type Stored = { list: List; version?: number; waiting?: true; who?: string };
const KEY = 'yavaya.lista';

export function storedList(who?: string): Stored {
  try {
    const found = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Stored | null;
    if (!found || (typeof found.version === 'number' && found.who !== who)) return { list: NO_LIST, ...(who ? { who } : {}) };
    return { list: readList(found.list), ...(typeof found.version === 'number' ? { version: found.version } : {}), ...(found.waiting ? { waiting: true as const } : {}), ...(who ? { who } : {}) };
  } catch { return { list: NO_LIST }; }
}
export function storeList(stored: Stored): void {
  try { localStorage.setItem(KEY, JSON.stringify(stored)); } catch { /* A telephone without room: it lasts until the page is closed. */ }
}

/** What Roxi answered with. */
export const storeAnswer = ({ version, ...list }: List & { version?: number }, who?: string): void => storeList({ list, ...(version === undefined ? {} : { version }), ...(who ? { who } : {}) });

/** Tells the server, which answers with the list as it is now, also with what was written on another telephone. Null without signal. */
export async function tellServer(stored: Stored): Promise<Stored | null> {
  try {
    const answer = await fetch('/api/roxi/list', stored.waiting || (stored.version === undefined && stored.list.things.length)
      ? { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ list: stored.list, version: stored.version }), signal: AbortSignal.timeout(12_000) }
      : { credentials: 'same-origin', signal: AbortSignal.timeout(12_000) });
    const said = (await answer.json()) as { ok: boolean; list?: unknown; version?: number };
    return said.ok ? { list: readList(said.list), version: said.version ?? 0, ...(stored.who ? { who: stored.who } : {}) } : null;
  } catch { return null; }
}
