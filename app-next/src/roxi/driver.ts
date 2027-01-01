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

import { isHere } from '../hub/medical.ts';
import { ROOMS as INSIDE } from '../hub/rooms.ts';
import { READY_PATH, readReady } from '../shop/ready.ts';

export type Screen =
  | { kind: 'shop'; query: string }
  | { kind: 'listing'; id: string }
  | { kind: 'sell'; fields: Record<string, string> }
  | { kind: 'mine' }
  | { kind: 'fiado' }
  | { kind: 'meet'; id: string; title: string; role: 'buyer' | 'seller' }
  /** A district's own room (src/hub), and one of its tools. `with` is what the tool needs to start: an id, a code. */
  | { kind: 'hub'; district: string }
  | { kind: 'tool'; district: string; tool: string; with?: string; fromStudio?: true };

/** The screens the shop's window holds; the hubs have their own (src/hub/HubHost.tsx). */
export const inShop = (screen: Screen | null): boolean => screen !== null && screen.kind !== 'hub' && screen.kind !== 'tool';

export type DriverState = { screen: Screen | null; doing: string | null };

/**
 * A listing id in a path: a UUID, any case. Matches "/mercadito/0f8fad5b-d9cb-469f-a165-70867728950e";
 * rejects "/mercadito/publish" and "/mercadito/abc".
 * Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%5C%2Fmercadito%5C%2F%28%5B0-9a-f%5D%7B8%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B12%7D%29%24
 */
const LISTING_PATH = /^\/mercadito\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** The website's slug for each district that has a room in the app, and the room's own name. */
const ROOMS: Record<string, string> = {
  salud: 'salud', hogar: 'hogar', movilidad: 'movilidad', aprender: 'aprender', negocios: 'negocios', campo: 'campo', barrio: 'barrio', diaspora: 'diaspora',
  services: 'servicios', work: 'trabajo', community: 'comunidad', animals: 'animales', violeta: 'violeta', sanctuary: 'santuario', yavayago: 'yavayago',
};
/** The districts on the shared board: a post of theirs opens in the app (platform/src/config/boards.ts). */
const BOARDS = ['salud', 'hogar', 'movilidad', 'negocios', 'campo', 'barrio', 'diaspora'];
/** Pages that are one tool: where each opens. The rest of the path, when there is one, goes with it. */
const TOOLS: Record<string, { district: string; tool: string }> = {
  '/salud/compania': { district: 'salud', tool: 'company' },
  '/salud/buenos-dias': { district: 'salud', tool: 'sunrise' },
  // Not a page of the website: where the reminders to measure lead (src/vitals/WeekPage.tsx).
  '/salud/presion': { district: 'salud', tool: 'vitals' },
  // Not a page of the website: where the phone's own medicine reminders lead (src/salud/Care.tsx).
  '/salud/medicinas': { district: 'salud', tool: 'care' },
  // The same, for the rescue call: its alert opens the screen that is ringing (src/quiet/Rescue.tsx).
  '/violeta/llamada': { district: 'violeta', tool: 'rescue' },
  // And for a night of the moon somebody asked to be told about (src/work/Moon.tsx).
  '/campo/luna': { district: 'campo', tool: 'moon' },
  '/mercadito/guardadas': { district: 'mercado', tool: 'wanted' },
  '/notifications': { district: 'mercado', tool: 'alerts' },
};
/**
 * One word of a path, as ids, codes and slugs are written. Matches "0f8fad5b-d9cb" and "aZ9_x"; rejects "a/b" and "".
 * Tester: https://regex101.com/?flavor=javascript&regex=%5E%5BA-Za-z0-9_-%5D%2B%24
 */
const WORD = /^[A-Za-z0-9_-]+$/;
/** A post's id: a UUID. Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%5B0-9a-f%5D%7B8%7D%28-%5B0-9a-f%5D%7B4%7D%29%7B3%7D-%5B0-9a-f%5D%7B12%7D%24 */
const POST = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The rooms' part of the map: a district, one of its posts, or a page that is a tool. */
function roomForPath(pathname: string): Screen | null {
  const tool = TOOLS[pathname];
  if (tool && isHere(tool.tool)) return { kind: 'tool', ...tool };
  // An invitation: the page of the tool, and its code after it.
  const cut = pathname.lastIndexOf('/');
  const invited = TOOLS[pathname.slice(0, cut)];
  if (invited?.tool === 'sunrise' && WORD.test(pathname.slice(cut + 1))) return { kind: 'tool', ...invited, with: pathname.slice(cut + 1) };
  const [first = '', second = '', ...rest] = pathname.split('/').filter(Boolean);
  if (rest.length > 0) return null;
  if (first === 'trato' && WORD.test(second)) return { kind: 'tool', district: 'mercado', tool: 'deal', with: second };
  if (first === 'members' && WORD.test(second)) return { kind: 'tool', district: 'mercado', tool: 'stall', with: second };
  const district = Object.hasOwn(ROOMS, first) ? ROOMS[first]! : null;
  if (!district) return null;
  if (!second || INSIDE[district]?.stage === 'empty') return { kind: 'hub', district };
  return BOARDS.includes(first) && POST.test(second) ? { kind: 'tool', district, tool: 'post', with: second.toLowerCase() } : null;
}

/** Tools that belong to no room, and open from any. */
const ANYWHERE: readonly string[] = ['ask', 'safety'];
/** What the app had before there were rooms: screens of their own. */
const OLDER: Record<string, Screen> = { shop: { kind: 'shop', query: '' }, sell: { kind: 'sell', fields: {} }, mine: { kind: 'mine' }, fiado: { kind: 'fiado' } };
const LONGEST_START = 200;

/**
 * Every tool has an address inside the app, so Roxi can open any of them and our phone check can visit them all:
 * "/app/hogar/works?with=4x5" is the room of four by five metres, already built.
 */
function toolForPath({ pathname, searchParams }: URL): Screen | null {
  const [app, district = '', tool = '', ...rest] = pathname.split('/').filter(Boolean);
  if (app !== 'app' || rest.length > 0 || !Object.hasOwn(INSIDE, district)) return null;
  if (!tool || INSIDE[district]!.stage === 'empty') return { kind: 'hub', district };
  if (!INSIDE[district]!.tools.includes(tool) && !ANYWHERE.includes(tool)) return null;
  if (Object.hasOwn(OLDER, tool)) return OLDER[tool]!;
  const start = searchParams.get('with')?.slice(0, LONGEST_START);
  return { kind: 'tool', district, tool, ...(start ? { with: start } : {}) };
}

/** The native screen for a website path, or null when the app has none (the website opens). */
export function screenForPath(path: string, draft: Record<string, string> = {}): Screen | null {
  const url = new URL(path, 'https://app.invalid');
  if (url.pathname === '/lo-busco') {
    const seed = url.searchParams.get('q')?.trim().slice(0, 84);
    return { kind: 'tool', district: 'mercado', tool: 'trade', ...(seed ? { with: 'new:' + seed } : {}) };
  }
  if (url.pathname === '/cotizaciones') {
    const focus = url.searchParams.get('focus') ?? '';
    return { kind: 'tool', district: 'negocios', tool: 'trade', with: 'quotes:' + (POST.test(focus) ? focus : '') };
  }
  if (url.pathname === '/mi-negocio/resultados') return { kind: 'tool', district: 'negocios', tool: 'trade', with: 'results' };
  if (url.pathname.startsWith('/app/')) return toolForPath(url);
  if (url.pathname === '/mercadito' || url.pathname === '/mercadito/') return { kind: 'shop', query: url.searchParams.get('q') ?? '' };
  if (url.pathname === '/mercadito/publish') return { kind: 'sell', fields: draft };
  if (url.pathname === READY_PATH) { const said = readReady(url.hash); return said ? { kind: 'sell', fields: { ...said, from: 'ready' } } : { kind: 'shop', query: '' }; }
  if (url.pathname === '/mercadito/mine') return { kind: 'mine' };
  if (url.pathname === '/fiado') return { kind: 'fiado' };
  const listing = LISTING_PATH.exec(url.pathname);
  return listing ? { kind: 'listing', id: listing[1]!.toLowerCase() } : roomForPath(url.pathname);
}

let state: DriverState = { screen: null, doing: null };
const listeners = new Set<() => void>();

/** Where the member came from, oldest first: "Volver" goes there, whichever door they came in by. */
let trail: Screen[] = [];
const MOST_BACK = 12;
/** Two screens with the same name are one place: a search that changes, or a form being filled in, is not a step. */
const nameOf = (screen: Screen): string => [screen.kind, 'district' in screen ? screen.district : '', 'tool' in screen ? screen.tool : '', 'id' in screen ? screen.id : '', 'with' in screen ? (screen.with ?? '') : ''].join('|');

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
  /** Opens a native screen (the member's own tap, or Roxi's). With `instead`, in place of this one: going back skips it. */
  show(screen: Screen, instead = false): void {
    // Also cover direct tool requests from saved actions and voice, before recording history.
    if (screen.kind === 'tool' && INSIDE[screen.district]?.stage === 'empty') {
      screen = { kind: 'hub', district: screen.district };
    }
    const from = state.screen;
    const before = trail.findLastIndex((step) => nameOf(step) === nameOf(screen));
    // Somewhere they had already been is a way back, not one more step away.
    if (before >= 0) trail = trail.slice(0, before);
    else if (from && !instead && nameOf(from) !== nameOf(screen)) trail = [...trail, from].slice(-MOST_BACK);
    set({ screen });
  },
  /** The screen this one was opened from, when it was not the stage. */
  from: (): Screen | null => trail.at(-1) ?? null,
  /** One step back: the screen they came from, or the stage. */
  back(): void {
    const last = trail.at(-1) ?? null;
    trail = trail.slice(0, -1);
    set({ screen: last });
  },
  /** Back to the stage. */
  close(): void {
    trail = [];
    set({ screen: null });
  },
  /** What Roxi is doing now, shown while she does it; null when she is done. */
  doing: (line: string | null): void => set({ doing: line }),
  /**
   * Roxi's "navigate": true when the app showed its own screen, false when the caller should
   * open the website instead.
   */
  go(path: string, draft?: Record<string, string>): boolean {
    const screen = screenForPath(path, draft);
    if (!screen) return false;
    driver.show(screen);
    return true;
  },
};
