/**
 * Somebody who comes from the app that Google Play gives out (docs/STORE-VISIT.md).
 *
 * Google takes no app that leads people to buy something digital outside its
 * own billing (https://support.google.com/googleplay/android-developer/answer/9858738).
 * The app sells nothing, but it opens pages of this site, and the site sells
 * tokens, Roxi's plans and credits, the game's gems and the studio's credits. So that app marks
 * every page it opens, and for whoever comes that way those shops do not
 * exist: no button, no page, no checkout. Physical things are not concerned.
 *
 * Read by the edge middleware: no server imports here.
 */
export const STORE_PARAM = 'tienda';
export const STORE_VALUE = 'google';
/** Kept a while, so that the pages reached from the first one are the same. */
export const STORE_COOKIE = 'yv_tienda';
export const STORE_MAX_AGE = 60 * 60 * 2;
/** What the middleware tells the pages. Whatever a browser sends under this name is dropped. */
export const STORE_HEADER = 'x-yavaya-store';
/** Where a closed shop leads. */
export const STORE_CLOSED_PATH = '/fuera-de-la-app';
export const SHOPS = ['/tokens', '/pricing', '/account/tokens', '/roxi', '/play', '/estudio'];

export const isShop = (pathname: string): boolean => SHOPS.some((shop) => pathname === shop || pathname.startsWith(`${shop}/`));

/**
 * `typed`: the page was opened by the person and not from another page. Without
 * the mark, that is their own browser, which must not be left without shops
 * because of the app.
 */
export function storeVisit(from: { param: string | null; cookie: string | undefined; typed: boolean }): 'arrives' | 'stays' | 'leaves' | 'no' {
  if (from.param === STORE_VALUE) return 'arrives';
  if (!from.cookie) return 'no';
  return from.typed ? 'leaves' : 'stays';
}
