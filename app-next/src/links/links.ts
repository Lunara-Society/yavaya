/** The hosts whose links the app opens itself (app.json, intentFilters; platform/src/app/.well-known/assetlinks.json). */
const HOSTS: readonly string[] = ['yavaya.lat', 'www.yavaya.lat'];

/** The page a yavaya.lat link asks for, or null for any other link: a sign-in coming back, another site. */
export function pathOf(link: string): string | null {
  try {
    const url = new URL(link);
    return url.protocol === 'https:' && HOSTS.includes(url.hostname.toLowerCase()) ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}
