import { useCallback, useEffect, useRef, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { useAuth } from '../../../mobile/src/business/auth';
import { showcases } from './showcase';

// Local and opt-in. Keep just a catalog key, never a listing, query, or location.
// A late storage read must never take the stage back from someone already browsing.
export function useReturn(resume: (id: number) => void) {
  const { status, member } = useAuth();
  const account = status === 'signed_out' ? 'guest' : member?.yayId;
  const key = account ? 'nexus.return.v1.' + (member ? 'member.' : '') + account.replace(/[^a-zA-Z0-9._]/g,
    c => '-' + c.charCodeAt(0).toString(16) + '-') : null;
  const [enabledFor, setEnabledFor] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [pin,setPin] = useState<{key:string;id:number|null}|null>(null);
  const writes=useRef(Promise.resolve());
  const favoriteKey=key ? key.replace('nexus.return.v1.','nexus.favorite.v1.') : null;
  useEffect(()=>{
    let current=true;
    setPin(null);
    if (!favoriteKey) return;
    void writes.current.then(()=>SecureStore.getItemAsync(favoriteKey)).then(value=>{
      const id=showcases.findIndex(d=>d.key===value);
      if(current)setPin({key:favoriteKey,id:id<0?null:id});
    }).catch(()=>undefined);
    return ()=>{current=false;};
  },[favoriteKey]);
  const favorite=pin?.key===favoriteKey?pin.id:null;
  const pinDistrict=(id:number|null)=>{
    if(!favoriteKey || pin?.key!==favoriteKey || (id!==null&&!showcases[id]))return;
    const next={key:favoriteKey,id};
    setPin(next);
    writes.current=writes.current.then(()=>id===null?SecureStore.deleteItemAsync(favoriteKey):
      SecureStore.setItemAsync(favoriteKey,showcases[id]!.key)).catch(()=>setPin(current=>current===next?pin:current));
  };
  const dirty = useRef(false);
  const enabled = key !== null && enabledFor === key;
  const interact = useCallback(() => { dirty.current = true; }, []);
  useEffect(() => {
    let current = true;
    setEnabledFor(null);
    setLoaded(null);
    if (!key) return;
    void SecureStore.getItemAsync(key).then(saved => {
      if (!current) return;
      setLoaded(key);
      if (!saved) return;
      const id = showcases.findIndex(x => x.key === saved);
      if (saved !== 'on' && id < 0) return;
      setEnabledFor(key);
      if (!dirty.current && id >= 0) resume(id);
    }).catch(() => undefined);
    return () => { current = false; };
  }, [key, resume]);
  const toggle = (on: boolean) => {
    if (!key) return;
    interact();
    setEnabledFor(on ? key : null);
    const write = on ? SecureStore.setItemAsync(key, 'on') : SecureStore.deleteItemAsync(key);
    void write.catch(() => setEnabledFor(on ? null : key));
  };
  const opened = (id: number) => {
    interact();
    if (key && enabled && showcases[id]) {
      void SecureStore.setItemAsync(key, showcases[id].key).catch(() => undefined);
    }
  };
  return { favorite, pinDistrict, canPin:pin?.key===favoriteKey, enabled, available: key !== null && loaded === key, interact, opened, toggle };
}
