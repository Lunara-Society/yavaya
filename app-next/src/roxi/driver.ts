/**
 * Roxi drives the app (owner, 17 Dec: "our own version, through Roxi"). Her tools were written
 * for the website: they "navigate" to a page. In the app those pages are native screens, so
 * every path she opens comes here first. A path the app has a screen for opens that screen,
 * while the member watches; anything else still opens the website, as before.
 *
 * `doing` is the one line that says what she is doing right now ("Buscando heladera…"),
 * so the member can watch her work and stop or redirect her at any moment.
 * Nothing here publishes, pays or sends: the screens she opens wait for the member's tap.
 */

export type Screen =
  | { kind: 'shop'; query: string }
  | { kind: 'listing'; id: string }
  | { kind: 'sell'; fields: Record<string, string> }
  | { kind: 'mine' }
  | { kind: 'fiado' }
  | { kind: 'meet'; id: string; title: string; role: 'buyer' | 'seller' };

export type DriverState = { screen: Screen | null; doing: string | null };

/**
 * A listing id in a path: a UUID, any case. Matches "/mercadito/0f8fad5b-d9cb-469f-a165-70867728950e";
 * rejects "/mercadito/publish" and "/mercadito/abc".
 * Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%5C%2Fmercadito%5C%2F%28%5B0-9a-f%5D%7B8%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B12%7D%29%24
 */
const LISTING_PATH = /^\/mercadito\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** The native screen for a website path, or null when the app has none (the website opens). */
export function screenForPath(path: string, draft: Record<string, string> = {}): Screen | null {
  const url = new URL(path, 'https://app.invalid');
  if (url.pathname === '/mercadito' || url.pathname === '/mercadito/') return { kind: 'shop', query: url.searchParams.get('q') ?? '' };
  if (url.pathname === '/mercadito/publish') return { kind: 'sell', fields: draft };
  if (url.pathname === '/mercadito/mine') return { kind: 'mine' };
  if (url.pathname === '/fiado') return { kind: 'fiado' };
  const listing = LISTING_PATH.exec(url.pathname);
  return listing ? { kind: 'listing', id: listing[1]!.toLowerCase() } : null;
}

let state: DriverState = { screen: null, doing: null };
const listeners = new Set<() => void>();

function set(next: Partial<DriverState>): void {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export const driver = {
  get: (): DriverState => state,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** Opens a native screen (the member's own tap, or Roxi's). */
  show: (screen: Screen): void => set({ screen }),
  /** Back to the stage. */
  close: (): void => set({ screen: null }),
  /** What Roxi is doing now, shown while she does it; null when she is done. */
  doing: (line: string | null): void => set({ doing: line }),
  /**
   * Roxi's "navigate": true when the app showed its own screen, false when the caller should
   * open the website instead.
   */
  go(path: string, draft?: Record<string, string>): boolean {
    const screen = screenForPath(path, draft);
    if (!screen) return false;
    set({ screen });
    return true;
  },
};
