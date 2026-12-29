/** One card in the Mercadito list, as the server's feed door sends it (api/mobile/v1/feed/[district]). */
export type ShopItem = {
  id: string;
  title: string;
  /** The price, already formatted for the member's locale. */
  detail: string;
  place: string | null;
  image: string | null;
  path: string;
  featured: boolean;
  seller?: {name:string;yayId:string};
  at: string;
};

export type ShopPage = { items: ShopItem[]; hasMore: boolean; page: number };

/**
 * Adds a page to what the list already shows. A listing can move between pages while the member
 * scrolls (a new one is published, one is renewed), so the same id may arrive twice: keep the first.
 */
export function addPage(shown: ShopItem[], next: ShopItem[]): ShopItem[] {
  const seen = new Set(shown.map((item) => item.id));
  return [...shown, ...next.filter((item) => !seen.has(item.id))];
}

/** Reads the feed's reply; anything malformed counts as an empty last page rather than a crash. */
export function readPage(body: unknown): ShopPage {
  const value = (body ?? {}) as Partial<ShopPage>;
  return {
    items: Array.isArray(value.items) ? value.items : [],
    hasMore: value.hasMore === true,
    page: typeof value.page === 'number' ? value.page : 1,
  };
}
