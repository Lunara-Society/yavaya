import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest, sessionToken } from '../../../mobile/src/business/api';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { reelPath } from './geography';
import { filmOf } from '../films/library';
import { S } from '../strings';
import { districtPath } from './pages';
import { readReel, type Clip } from './glass';
import { showcases } from './showcase';

export function useReel(id:number,general:boolean,checking:boolean,place?:string) {
  const [items,setItems] = useState<Clip[]>([]);
  const [index,setIndex] = useState(0);
  const [cycle,setCycle] = useState(0);
  const [offline,setOffline] = useState(false);
  const fallback = useMemo<Clip>(() => {
    const entry = showcases[id];
    return {src:filmOf(entry),poster:null,id:null,byline:'',title:S.districtNames[id],ai:false,
      aspect:entry.aspect,action:null,page:null,district:districtPath(entry.key)?.slice(1) ?? null,captions:null};
  },[id]);

  useEffect(() => {
    if (checking) return;
    const district = general ? null : fallback.district;
    const token = sessionToken();
    let stale = false;
    // A fast sweep across the district rail should not queue a request for each intermediate stop.
    const timer = setTimeout(async () => {
      const reply = await apiRequest(reelPath(district,place),
        {timeoutMs:3900});
      if (stale || token !== sessionToken()) return;
      const result = reply.ok ? readReel(reply.body,district,!!token) : [];
      if (result.length) setItems(result);
      else setOffline(true);
    },120);
    return () => { stale = true; clearTimeout(timer); };
  },[fallback,general,checking,cycle,place]);

  // Any failure leaves a playable, local film. No synthetic posts or offers.
  const failed = useCallback(() => {
    setItems(current => current.filter((_,i) => i !== index));
    setIndex(0);
    setOffline(true);
  },[index]);
  const retry = useCallback(() => { setOffline(false); setCycle(n=>n+1); },[]);
  const step = useCallback((delta:number) => {
    if (items.length > 1) setIndex(n=>(n+delta+items.length)%items.length);
  },[items.length]);
  return {clip:items[index] ?? fallback,loading:!items.length && !offline,offline:!items.length && offline,
    count:items.length,index,step,failed,retry,cycle};
}

/** Reporting is best effort. Watch time comes from actual playback, never the opening or a poster. */
export function report(id:string,token:string|null,action:'link'|'view',watchedMs?:number,replay=false) {
  if (token !== sessionToken()) return;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(),4500);
  void fetch(SERVER_URL+'/api/mirador/videos/'+encodeURIComponent(id), {
    method:'POST',signal:abort.signal,
    headers:{'Content-Type':'application/json', Origin:SERVER_URL, ...(token ? {Authorization:'Bearer '+token} : {})},
    body:JSON.stringify({action,watchedMs,replay}),
  }).catch(()=>undefined).finally(()=>clearTimeout(timer));
}
