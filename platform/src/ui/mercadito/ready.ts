import { MERCADITO_RULES } from '@/config/business-rules';

/**
 * A listing somebody prepared for its seller ("Traé a quien vende"). The link carries it after the "#", the part a browser
 * never sends to us: we know nothing of it until the seller publishes. The app writes and reads the same link
 * (app-next/src/shop/ready.ts): change both together. Whoever makes a link can write anything in it, so it is only ever shown
 * as text, cut to size, without addresses, and with our own words around it.
 */
export type ReadyListing = { title: string; price?: string; /** A code, or "$" when the ad said only that. */ currency?: string; category?: string; condition?: string; description?: string };

const SAID_MAX = 600;
/** Only digits. Matches "4500"; rejects "4,500" and "". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B1%2C10%7D%24 */
const PRICE = /^\d{1,10}$/;
/** A money's code, or "$". Matches "NIO"; rejects "nio". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%3F%3A%5BA-Z%5D%7B3%7D%7C%5C%24%29%24 */
const MONEY = /^(?:[A-Z]{3}|\$)$/;
/** An address inside the text: it would lead away from Yavaya. Matches "https://x.com/a" and "www.x.com"; leaves "sin uso". Tester: https://regex101.com/?flavor=javascript&flags=gi&regex=%28%3F%3Ahttps%3F%3A%5C%2F%5C%2F%7Cwww%5C.%29%5CS%2B */
const ADDRESS = /(?:https?:\/\/|www\.)\S+/gi;
const plain = (value: string | null, most: number) => (value ?? '').replace(ADDRESS, '').trim().slice(0, most);
/** A key of ours, as "home" or "like_new"; whoever shows it looks it up. Rejects "<b>". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Ba-z_%5D%7B1%2C24%7D%24 */
const WORD = /^[a-z_]{1,24}$/;
const word = (value: string | null) => (value && WORD.test(value) ? value : undefined);

export function readReady(hash: string): ReadyListing | null {
  const said = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const title = plain(said.get('t'), MERCADITO_RULES.titleMaxLength);
  if (!title) return null;
  const price = said.get('p') ?? '';
  const money = said.get('m') ?? '';
  return {
    title,
    price: PRICE.test(price) ? price : undefined,
    currency: MONEY.test(money) ? money : undefined,
    category: word(said.get('c')),
    condition: word(said.get('e')),
    description: plain(said.get('d'), SAID_MAX) || undefined,
  };
}

/** The money it goes out in once its town is known: dollars when it was said in dollars, else the town's. A lone "$" is pesos in Mexico and dollars in the rest of the region. */
export function moneyFor(said: string | undefined, local: string): string {
  if (said === '$') return local === 'MXN' ? local : 'USD';
  return said === 'USD' ? said : local;
}

/* Kept in the seller's own browser while they sign in or confirm their email, which may take a day and another tab. */
const KEPT = 'yavaya.ready';
const KEPT_MS = 7 * 24 * 60 * 60 * 1000;
export const keepReady = (hash: string): void => { try { localStorage.setItem(KEPT, JSON.stringify({ hash, at: Date.now() })); } catch { /* A browser that keeps nothing: they will write it again. */ } };
export const dropReady = (): void => { try { localStorage.removeItem(KEPT); } catch { /* Nothing was kept. */ } };
export function keptReady(): ReadyListing | null {
  try {
    const kept = JSON.parse(localStorage.getItem(KEPT) ?? 'null') as { hash?: unknown; at?: unknown } | null;
    if (!kept || typeof kept.hash !== 'string' || typeof kept.at !== 'number') return null;
    if (Date.now() - kept.at < KEPT_MS) return readReady(kept.hash);
    dropReady();
  } catch {
    /* Not ours, or not readable. */
  }
  return null;
}
