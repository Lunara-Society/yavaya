/**
 * Google Play's app may not lead to a shop for digital things, and the website has some (platform/docs/STORE-VISIT.md). It marks the
 * pages it opens, and for those the website closes its shops. The everyday app opens them as they are.
 */
export const isStoreApp = process.env.EXPO_PUBLIC_STORE === 'google';
/** `/a?b=1#c` → `/a?b=1&tienda=google#c`. */
export function marked(address: string, store = isStoreApp): string {
  if (!store) return address;
  const [page = '', place] = address.split('#');
  return `${page}${page.includes('?') ? '&' : '?'}tienda=google${place === undefined ? '' : `#${place}`}`;
}
