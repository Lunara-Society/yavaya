/** What a seller can do to one of their listings; the server decides which (api/mobile/v1/mercadito/mine). */
export type OwnAction = 'sold' | 'reserve' | 'unreserve' | 'withdraw' | 'renew';

/** One of the member's own listings, as "Mis anuncios" shows it. */
export type OwnListing = {
  id: string;
  title: string;
  price: string;
  status: string;
  statusLabel: string;
  place: string;
  image: string | null;
  featured: boolean;
  publishedAt: string;
  renewedAt: string | null;
  renewableAt: string | null;
  actions: OwnAction[];
  editPath: string | null;
};

export type MinePage = { items: OwnListing[]; renewCost: number | null };

const KNOWN: readonly OwnAction[] = ['sold', 'reserve', 'unreserve', 'withdraw', 'renew'];

/**
 * Reads the server's reply. Anything malformed counts as an empty list, and an action this
 * version of the app does not know is dropped: a button it cannot explain is never shown.
 */
export function readMine(body: unknown): MinePage {
  const value = (body ?? {}) as { items?: unknown; renew?: { cost?: unknown } };
  const items = Array.isArray(value.items) ? (value.items as OwnListing[]) : [];
  return {
    items: items
      .filter((item) => item && typeof item.id === 'string' && typeof item.title === 'string')
      .map((item) => ({ ...item, actions: Array.isArray(item.actions) ? item.actions.filter((a) => KNOWN.includes(a)) : [] })),
    renewCost: typeof value.renew?.cost === 'number' ? value.renew.cost : null,
  };
}

/** Live listings first (what the seller still has to act on), then the rest; newest first within each. */
export function sortMine(items: OwnListing[]): OwnListing[] {
  const live = (item: OwnListing) => (item.status === 'published' || item.status === 'reserved' ? 0 : 1);
  return [...items].sort((a, b) => live(a) - live(b) || b.publishedAt.localeCompare(a.publishedAt));
}
