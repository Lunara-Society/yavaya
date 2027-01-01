import { STORE_PARAM } from '@/config/app-store';

/**
 * Words that others add to a link on its way: Facebook and Instagram, an advert, Google, TikTok, and our own app in the store. They ask a
 * page for nothing.
 */
const ADDED_ON_THE_WAY = new Set([STORE_PARAM, 'fbclid', 'mibextid', 'igsh', 'igshid', 'gclid', 'gbraid', 'wbraid', 'srsltid', 'ttclid', 'twclid', 'msclkid']);

/**
 * Whether an address is a page's own front, and not the answer to a search in it. Most people come by a link somebody shared, so a word that
 * only travelled along must not take the painted wall away from them.
 */
export const isFrontPage = (query: object) => Object.keys(query).every((word) => ADDED_ON_THE_WAY.has(word) || word.startsWith('utm_'));
