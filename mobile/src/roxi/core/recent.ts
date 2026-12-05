/** The member's recent searches as a list (core/memory.ts keeps it on the phone). Pure. */
/** How many searches are kept. */
export const RECENT_MAX = 6;

/** The newest first, without repeats, at most RECENT_MAX. Pure. */
export function addRecent(list: readonly string[], query: string): string[] {
  const q = query.trim();
  if (!q) return [...list];
  return [q, ...list.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, RECENT_MAX);
}
