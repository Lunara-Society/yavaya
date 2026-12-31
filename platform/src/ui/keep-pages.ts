/**
 * Keeps pages of ours on the telephone with everything that they are made of, to open them without signal (public/sw.js). The browser already
 * has nearly all of it, so it costs little of their data.
 */
/** What a page of ours is made of. Matches "/_next/static/chunks/12.js"; stops at a quote. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5C%2F_next%5C%2Fstatic%5C%2F%5B%5E%22%27%5C%5C%5Cs%29%3C%5D%2B */
const ASSET = /\/_next\/static\/[^"'\\\s)<]+/g;
/** Matches "/roxi/halo-mark.svg"; rejects "/api/roxi/list". Tester: https://regex101.com/?flavor=javascript&regex=%5C.%28%3F%3Ajs%7Ccss%7Cwoff2%7Cwebp%7Csvg%7Cpng%29%24 */
const FILE = /\.(?:js|css|woff2|webp|svg|png)$/;

/** The files that a page says it is made of. It arrives in pieces, and a piece may end in the middle of a name ("8c.cs", and then "s"): that one is there whole too, further on. */
export const madeOf = (page: string): string[] => (page.match(ASSET) ?? []).filter((file) => FILE.test(file));

export const canKeep = (): boolean => 'caches' in window && 'serviceWorker' in navigator;
/** Each version of the site is made of other files: these are the ones of the page that is open. */
export const version = (): string => [...document.querySelectorAll<HTMLScriptElement>('script[src*="/_next/static/"]')].map(({ src }) => src).sort().join(' ');

export async function keepPages(name: string, paths: readonly string[], also: readonly string[] = []): Promise<void> {
  await navigator.serviceWorker.register('/sw.js');
  // Without a session: nothing of theirs stays in a copy that anybody with the telephone can open.
  const pages = await Promise.all(paths.map(async (path) => {
    const page = await fetch(path, { credentials: 'omit' });
    if (!page.ok || page.redirected) throw new Error('page');
    return { path, page: page.clone(), text: await page.text() };
  }));
  const loaded = performance.getEntriesByType('resource').map(({ name: url }) => new URL(url)).filter(({ origin, pathname }) => origin === location.origin && FILE.test(pathname)).map(({ pathname, search }) => pathname + search);
  const wanted = new Set([...pages.flatMap(({ text }) => madeOf(text)), ...loaded]);
  const kit = await caches.open(name);
  const had = (await kit.keys()).map(({ url }) => { const { pathname, search } = new URL(url); return pathname + search; });
  const put = async (file: string) => { const got = await fetch(file); if (!got.ok) throw new Error('file'); await kit.put(file, got); };
  await Promise.all([...[...wanted].filter((file) => !had.includes(file)), ...also].map(put));
  // The pages last: one that is there has all of its files there too.
  for (const { path, page } of pages) await kit.put(path, page);
  await Promise.all(had.filter((file) => !wanted.has(file) && !paths.includes(file) && !also.includes(file)).map((file) => kit.delete(file)));
}
