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
  return { enabled, available: key !== null && loaded === key, interact, opened, toggle };
}
