/** Explicit saves only. No URL, coordinates, price, chat, payment or draft data. */
export type Bookmark = { kind: 'listing' | 'query' | 'video'; value: string; title: string };
export const maxBookmarks = 6;

export function bookmarkKey(memberId: string | null, signedOut: boolean) {
  if (signedOut) return 'shop.pins.v1.guest';
  if (!memberId) return null;
  // Fixed-length code points also keep punctuation from aliasing another profile.
  return 'shop.pins.v1.user.' + Array.from(memberId, c => c.codePointAt(0)!.toString(16).padStart(6,'0')).join('');
}

export function markQuery(query: string): Bookmark | null {
  const value = query.trim();
  return value && value.length <= 96 ? {kind:'query', value, title:value} : null;
}

export function markListing(id: string, label: string): Bookmark | null {
  if (!/^[a-z0-9_-]{1,80}$/i.test(id) || !label.trim()) return null;
  return { kind:'listing', value:id, title:Array.from(label.trim()).slice(0,45).join('') };
}

export function markVideo(id:string,label:string):Bookmark|null {
  if(!/^[a-z0-9_-]{1,80}$/i.test(id) || !label.trim())return null;
  return {kind:'video',value:id,title:Array.from(label.trim()).slice(0,45).join('')};
}

export function sameMark(a: Bookmark, b: Bookmark) {
  return a.kind === b.kind && a.value === b.value;
}

export function readMarks(saved: string | null) {
  const items: Bookmark[] = [];
  if (!saved) return items;
  try {
    const raw: unknown = JSON.parse(saved);
    if (!Array.isArray(raw)) return items;
    for (const it of raw) {
      if (typeof it?.value !== 'string' || typeof it.title !== 'string') continue;
      const mark = it.kind === 'listing' ? markListing(it.value,it.title) : it.kind === 'query' ? markQuery(it.value) :
        it.kind === 'video' ? markVideo(it.value,it.title) : null;
      if (mark && !items.some(item => sameMark(item, mark))) items.push(mark);
      if (items.length === maxBookmarks) break;
    }
  } catch { return []; }
  return items;
}

// Keep existing pins until explicitly removed, including on a shared phone.
export function toggleMark(items: Bookmark[], mark: Bookmark) {
  if (items.some(item => sameMark(item,mark))) return items.filter(item => !sameMark(item,mark));
  const next = [mark,...items];
  if (next.length > maxBookmarks || encodeURIComponent(JSON.stringify(next)).replace(/%[0-9A-F]{2}/gi, '_').length > 1800) return null;
  return next;
}
