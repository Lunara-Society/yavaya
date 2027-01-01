/** Public search surfaces. Keep filters and sensitive/member areas out of crawl discovery. */
export const PRIVATE_CRAWL_PATHS = [
  '/account', '/admin', '/api/', '/mcp', '/oauth/', '/auth/', '/violeta',
  '/notifications', '/settings', '/login', '/register', '/verify', '/buscar',
  '/*/mine', '/*/new', '/*/publish',
] as const;

/** The language allow rule must never override a more general private-path exclusion. */
export const CRAWL_LANGUAGE_ALLOW = '/*?lang=en$';
export const CRAWL_DISALLOWS = [...PRIVATE_CRAWL_PATHS, ...PRIVATE_CRAWL_PATHS.map(path => path + '*?lang=en$'), '/*?*'];

/** Canonical/hreflang values shared by HTML and sitemap. The root always has its slash. */
export function searchLanguagePaths(path: string) {
  const es = path === '/' ? '/' : path.replace(/\/$/, '');
  return { es, en: es + '?lang=en', 'x-default': es };
}
export function searchAlternates(path: string, named: string | null) {
  const languages = searchLanguagePaths(path);
  return { canonical: named === 'en' ? languages.en : languages.es, languages };
}

/** Owner's confirmed public test store (HANDOFF.md); not a real merchant for search.
 *  This does not suspend, delete or otherwise mutate the store. Remove this
 *  exception if the owner converts it to a genuine merchant and registers it as such. */
const KNOWN_TEST_STORE_ID = '2aac4916-8f95-4ccd-8b8b-ee2eb09d7734';
export const isKnownTestStore = (id: string) => id.toLowerCase() === KNOWN_TEST_STORE_ID;
