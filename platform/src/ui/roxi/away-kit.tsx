'use client';

import { useEffect, useState } from 'react';
import { canKeep, keepPages, version } from '@/ui/keep-pages';

/** Keeps on the telephone what the conversation needs without signal (docs/roxi/AWAY.md, public/sw.js). Only when they ask for it: it is their data plan. */
const [KIT, MADE_OF] = ['yavaya-sin-senal-1', 'yavaya.sin-senal'];
const PAGES = ['/roxi/chat', '/roxi/lista'];
/** The page has to be finished before anything is fetched for another day. */
const QUIET_MS = 6000;

async function keepKit(): Promise<void> {
  // Loaded first, so that its file is among the ones that are kept.
  await import('./away');
  await keepPages(KIT, PAGES);
  localStorage.setItem(MADE_OF, version());
}

export type AwayWords = Record<'keep' | 'keepLead' | 'keeping' | 'kept' | 'drop' | 'failed', string>;
export function AwayKit({ words }: { words: AwayWords }) {
  const [state, setState] = useState<'unknown' | 'no' | 'keeping' | 'kept' | 'failed'>('unknown');
  useEffect(() => {
    if (!canKeep()) return;
    let late: ReturnType<typeof setTimeout> | undefined;
    void caches.has(KIT).then((has) => {
      setState(has ? 'kept' : 'no');
      // The site changed since it was kept: the copy changes with it, by itself.
      if (has && navigator.onLine && localStorage.getItem(MADE_OF) !== version()) late = setTimeout(() => { void keepKit().catch(() => undefined); }, QUIET_MS);
    }).catch(() => undefined);
    return () => clearTimeout(late);
  }, []);
  const save = async () => { setState('keeping'); try { await keepKit(); setState('kept'); } catch { await caches.delete(KIT); setState('failed'); } };
  const drop = async () => { await caches.delete(KIT); localStorage.removeItem(MADE_OF); setState('no'); };
  if (state === 'unknown') return null;
  if (state === 'kept') return <span className="wr-kit" role="status">{words.kept} <button type="button" onClick={() => void drop()}>{words.drop}</button></span>;
  return <span className="wr-kit">{state === 'keeping' ? <span role="status">{words.keeping}</span> : <button type="button" onClick={() => void save()}>{words.keep}</button>}{state === 'failed' ? <span role="alert">{words.failed}</span> : <span>{words.keepLead}</span>}</span>;
}
