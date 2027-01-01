import type {Clip} from './glass.ts';
import {clipMark} from './home.ts';

// A nonzero server counter means a search changed, not that an item is
// still for sale. Don't send the query or private content to the home UI.
export function searchNews(payload:unknown) {
  if (!payload || typeof payload!=='object' || !('items' in payload) || !Array.isArray(payload.items)) return false;
  return payload.items.some(row=>row && typeof row.id==='string' && !!row.id &&
    Number.isSafeInteger(row.fresh) && row.fresh>0);
}
export function previewListing(clip:Clip) {
  if (!clip.id || clip.action?.signIn || clip.action?.kind!=='want') return null;
  const mark=clipMark({...clip,page:null});
  return mark?.kind==='listing' ? mark.value : null;
}

export function reelPosition(next:Clip[],current:Clip|undefined) {
  if (!current) return 0;
  const same=next.findIndex(clip=>clip.id===current.id && clip.src===current.src);
  return same<0?0:same;
}

export const refreshMs=5*60_000;
export const retryMs=60_000;
export function untilRefresh(checked:number,now:number,failed:boolean) {
  if (!checked || now<checked) return 0;
  return Math.max(0,checked+(failed?retryMs:refreshMs)-now);
}
