'use client';

import { useEffect, useState } from 'react';

/** Keeps on the telephone what the conversation needs without signal (docs/roxi/AWAY.md, public/sw.js). Only when they ask for it: it is their data plan. */
const [KIT, MADE_OF] = ['yavaya-sin-senal-1', 'yavaya.sin-senal'];
const PAGES = ['/roxi/chat', '/roxi/lista'];
/** What a page of ours is made of. Matches "/_next/static/chunks/12.js"; stops at a quote. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5C%2F_next%5C%2Fstatic%5C%2F%5B%5E%22%27%5C%5C%5Cs%29%3C%5D%2B */
const ASSET = /\/_next\/static\/[^"'\\\s)<]+/g;
/** Matches "/roxi/halo-mark.svg"; rejects "/api/roxi/list". Tester: https://regex101.com/?flavor=javascript&regex=%5C.%28%3F%3Ajs%7Ccss%7Cwoff2%7Cwebp%7Csvg%7Cpng%29%24 */
const FILE = /\.(?:js|css|woff2|webp|svg|png)$/;
/** The page has to be finished before anything is fetched for another day. */
const QUIET_MS = 6000;

const possible = () => 'caches' in window && 'serviceWorker' in navigator;
/** Each version of the site is made of other files: these are the ones of the page that is open. */
const version = () => [...document.querySelectorAll<HTMLScriptElement>('script[src*="/_next/static/"]')].map(({ src }) => src).sort().join(' ');

async function keepKit(): Promise<void> {
  await navigator.serviceWorker.register('/sw.js');
  await import('./away');
  // Without a session: nothing of theirs stays in a copy that anybody with the telephone can open.
  const pages = await Promise.all(PAGES.map(async (path) => {
    const page = await fetch(path, { credentials: 'omit' });
    if (!page.ok || page.redirected) throw new Error('page');
    return { path, page: page.clone(), text: await page.text() };
  }));
  const loaded = performance.getEntriesByType('resource').map(({ name }) => new URL(name)).filter(({ origin, pathname }) => origin === location.origin && FILE.test(pathname)).map(({ pathname, search }) => pathname + search);
  const wanted = new Set([...pages.flatMap(({ text }) => text.match(ASSET) ?? []), ...loaded]);
  const kit = await caches.open(KIT);
  const had = (await kit.keys()).map(({ url }) => { const { pathname, search } = new URL(url); return pathname + search; });
  await Promise.all([...wanted].filter((file) => !had.includes(file)).map(async (file) => {
    const got = await fetch(file);
    if (!got.ok) throw new Error('file');
    await kit.put(file, got);
  }));
  // The pages last: one that is there has all of its files there too.
  for (const { path, page } of pages) await kit.put(path, page);
  await Promise.all(had.filter((file) => !wanted.has(file) && !PAGES.includes(file)).map((file) => kit.delete(file)));
  localStorage.setItem(MADE_OF, version());
}

export type AwayWords = Record<'keep' | 'keepLead' | 'keeping' | 'kept' | 'drop' | 'failed', string>;
export function AwayKit({ words }: { words: AwayWords }) {
  const [state, setState] = useState<'unknown' | 'no' | 'keeping' | 'kept' | 'failed'>('unknown');
  useEffect(() => {
    if (!possible()) return;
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
