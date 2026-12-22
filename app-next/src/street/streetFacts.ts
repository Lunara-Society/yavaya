import type { ShopItem } from '../shop/paging.ts';

/**
 * Who has a stall on the street (Street.tsx): one per seller, with their things in it, in the order the
 * market itself uses. Between them there is always a free one in sight, because the street is still being filled.
 */
export type Seller = { name: string; yayId: string };
export type Stall = { key: string; seller: Seller | null; items: ShopItem[] };

/** The street never looks shorter than this, however few sell yet. */
const LEAST = 12;
/** What the scene can hold (src/engine/streetScene.ts, MOST). */
const MOST = 24;
/** After this many taken stalls comes a free one. */
const FREE_EVERY = 4;

export function sellersOf(items: ReadonlyArray<ShopItem & { seller?: Seller }>): Stall[] {
  // A server that does not say who sells it gives every thing its own stall.
  const byKey = items.filter((item) => item.image).reduce((stalls, item) => {
    const key = item.seller?.yayId ?? item.id;
    const known = stalls.get(key);
    return stalls.set(key, known ? { ...known, items: [...known.items, item] } : { key, seller: item.seller ?? null, items: [item] });
  }, new Map<string, Stall>());
  return [...byKey.values()];
}

/** The whole street: taken stalls, and null where one is free. */
export function streetOf(sellers: readonly Stall[]): Array<Stall | null> {
  const street = sellers.flatMap((stall, index): Array<Stall | null> => (index % FREE_EVERY === FREE_EVERY - 1 ? [stall, null] : [stall])).slice(0, MOST - 1);
  // There is always one more place at the end, and both sides of the street are the same length.
  const length = Math.min(MOST, Math.max(LEAST, street.length + 1 + ((street.length + 1) % 2)));
  return Array.from({ length }, (_, i) => street[i] ?? null);
}
