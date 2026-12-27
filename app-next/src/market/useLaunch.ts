import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useRef } from 'react';
import { apiRequest, sessionToken } from '../../../mobile/src/business/api';
import { sessionTag, type AuthState } from '../../../mobile/src/business/auth';
import { launchKey, ownerFor, readAudience, recentlyOpened } from './launch';

const audienceKey = 'stage.audience.v1';
const read = (key: string) => SecureStore.getItemAsync(key).catch(() => null);
const save = (key: string, value: string) => SecureStore.setItemAsync(key, value).catch(() => undefined);

// Read only local data on the launch path. The verified member updates the
// cache in the background, including after a sign-in or a change of account.
export function useLaunch({ status, member, token }: AuthState) {
  const id = member?.yayId;
  const last = useRef(new Map<string, string>());
  const current = useRef({key: launchKey(), owner: false});
  const observed = useRef(0);
  const loadLaunch = useCallback(async () => {
    const revision = observed.current;
    const [tag, raw] = await Promise.all([sessionTag().catch(() => null), read(audienceKey)]);
    const cached = readAudience(raw, tag);
    const key = cached ? launchKey(cached.id) : tag ? 'stage.pending.' + tag : launchKey();
    const time = await read(key);
    if (time && !last.current.has(key)) last.current.set(key, time);
    if (observed.current === revision) current.current = {key, owner: cached?.owner ?? false};
  }, []);

  useEffect(() => {
    if (status === 'checking') return;
    if (status === 'signed_in' && (!id || !token)) return; // offline restore
    let stale = false;
    async function sync() {
      const tag = token ? await sessionTag(token) : null;
      const key = launchKey(id);
      const [time, raw, provisional] = await Promise.all([read(key), read(audienceKey),
        tag ? read('stage.pending.' + tag) : null]);
      if (stale || token !== sessionToken()) return;
      const cached = readAudience(raw, tag);
      const known = cached?.id === id ? cached : null;
      const pending = tag ? last.current.get('stage.pending.' + tag) ?? provisional : null;
      if (time && !last.current.has(key)) last.current.set(key, time);
      if (tag && pending && Number(pending) > Number(last.current.get(key) ?? 0)) {
        last.current.set(key, pending);
        void SecureStore.setItemAsync(key, pending).then(() => SecureStore.deleteItemAsync('stage.pending.' + tag)).catch(() => undefined);
      }
      observed.current++;
      current.current = {key, owner: known?.owner ?? false};
      if (!id || !tag) {
        void SecureStore.deleteItemAsync(audienceKey).catch(() => undefined);
        return;
      }
      if (known && recentlyOpened(String(known.checked), Date.now(), false)) return;
      await save(audienceKey, JSON.stringify({tag, id, owner: known?.owner ?? false, checked: 0}));
      if (stale || token !== sessionToken()) return;
      const reply = await apiRequest('/api/roxi/me', {timeoutMs: 4500});
      if (!reply.ok || stale || token !== sessionToken()) return;
      const owner = ownerFor(reply.body, id);
      if (owner === null) return;
      current.current.owner = owner;
      await save(audienceKey, JSON.stringify({tag, id, owner, checked: Date.now()}));
    }
    void sync().catch(() => undefined);
    return () => { stale = true; };
  }, [id, status, token]);

  const recent = useCallback(() => {
    const {key, owner} = current.current;
    return recentlyOpened(last.current.get(key) ?? null, Date.now(), owner);
  }, []);
  const mark = useCallback(() => {
    const {key} = current.current;
    const time = String(Date.now());
    last.current.set(key, time);
    void save(key, time);
  }, []);
  return {loadLaunch, recent, mark};
}
