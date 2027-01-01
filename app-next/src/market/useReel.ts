import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest, sessionToken } from '../../../mobile/src/business/api';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { reelPath } from './geography';
import { filmOf } from '../films/library';
import { S } from '../strings';
import { districtPath } from './pages';
import { readReel, type Clip } from './glass';
import { reelPosition, untilRefresh } from './miradorFacts';
import { reelKey } from './home';
import { showcases } from './showcase';

export function useReel(id:number,general:boolean,account:string,enabled:boolean,place?:string,watching=false) {
  const scope=reelKey(account,id,general,place);
  const [picked,select]=useState(false);
  const [previous,setPrevious]=useState(scope);
  const [items,setItems] = useState<Clip[]>([]);
  const [index,setIndex] = useState(0);
  const [cycle,setCycle] = useState(0);
  const [checked,stamp]=useState(0);
  const [unreachable,fail]=useState(false);
  const [offline,setOffline] = useState(false);
  // Clear the old account's poster and links before any children render.
  if (previous!==scope) {
    setPrevious(scope);select(false);stamp(0);fail(false);setItems([]);setIndex(0);setOffline(false);setCycle(0);
  }
  const fallback = useMemo<Clip>(() => {
    const entry = showcases[id];
    return {src:filmOf(entry),poster:null,id:null,byline:'',title:S.districtNames[id],ai:false,
      aspect:entry.aspect,action:null,page:null,district:districtPath(entry.key)?.slice(1) ?? null,captions:null};
  },[id]);

  useEffect(() => {
    if (watching) select(true);
    if (!enabled || !account || (watching && (items.length || offline))) return;
    const district=general?null:fallback.district;
    const token=sessionToken();
    let stale=false;
    // Refresh only the small preview. Never replace a clip under a viewer.
    // A backgrounded or covered stage holds no timer.
    const timer=setTimeout(async()=>{
      if (stale || token!==sessionToken()) return;
      const reply=await apiRequest(reelPath(district,place),{timeoutMs:3900}).catch(()=>null);
      if (stale || token!==sessionToken()) return;
      const result=reply?.ok?readReel(reply.body,district,!!token):[];
      stamp(Date.now());fail(!reply?.ok);
      setIndex(reelPosition(result,picked?items[index]:undefined));
      setItems(result);setOffline(!result.length);
    },Math.max(160,untilRefresh(checked,Date.now(),unreachable)));
    return ()=>{stale=true;clearTimeout(timer);};
  },[fallback,general,account,enabled,cycle,place,offline,items,index,checked,watching,unreachable,picked]);

  // Any failure leaves a playable, local film. No synthetic posts or offers.
  const failed = useCallback(() => {
    setItems(current => current.filter((_,i) => i !== index));
    setIndex(0);
    setOffline(true);fail(true);stamp(Date.now());
  },[index]);
  const retry = useCallback(() => { stamp(0);fail(false);setOffline(false); setCycle(n=>n+1); },[]);
  const step = useCallback((delta:number) => {
    if (items.length > 1) setIndex(n=>(n+delta+items.length)%items.length);
  },[items.length]);
  const clip=items[index] ?? fallback;
  // An unopened card owns metadata only. The last playhead lives in memory,
  // scoped to this exact clip, so closing releases the decoder.
  const resume=useMemo(()=>({time:0,paused:false}),[clip,cycle,scope]);
  return {clip,resume,scope,unreachable,loading:!items.length && !offline,offline:!items.length && offline,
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
