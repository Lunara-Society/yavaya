/**
 * One shape for everything Yavaya lists (directive, chapter 18): a product, a
 * home, a job, a service, a business, a ride, a community post, a class, an
 * animal, a place, and whatever comes next. Roxi and the presentation engine
 * (ListingStage) read only this shape, so a new kind of content needs an
 * adapter here and nothing else.
 *
 * Every field comes from the record itself, as the server sent it. Nothing is
 * filled in: a listing without a price has `price: null`, never a guess; a
 * listing without photos has no media. Pure (no React Native), so it is tested
 * under node.
 */
import type { FeedItem } from '../business/feed';

export type ListingKind = 'product' | 'property' | 'job' | 'service' | 'business' | 'transport' | 'community' | 'education' | 'animal' | 'place' | 'other';

export type Media = { kind: 'photo'; uri: string };

/**
 * A 3D model of the item. `listing` is the seller's own scan or model of this
 * very item; `generated` was made by a machine and is only ever shown labelled
 * as an illustration, never as the item (chapter 19).
 */
export type Model3D = { uri: string; provenance: 'listing' | 'generated' };

/** A price as the record states it: its text, and its amount when the server sent the amount itself. */
export type Price = { text: string; minor: number | null; currency: string | null };

export type ListingAction = { kind: 'open' | 'publish'; label: string; path: string; needs: 'none' | 'member' };

export type Listing = {
  /** Stable across sources: the item's own page. */
  key: string;
  kind: ListingKind;
  district: string;
  title: string;
  /** The line the source shows under the title, untouched. */
  summary: string;
  description: string | null;
  media: Media[];
  price: Price | null;
  location: string | null;
  actions: ListingAction[];
  /** Who may see it, and who may act on it: acting (writing, buying, applying) always needs a member. */
  permissions: { view: 'public' | 'members'; act: 'member' };
  model3d: Model3D | null;
  source: { path: string; via: 'feed' | 'roxi' };
};

/** Each district's content, by kind. A district not listed here lists `other` until it is mapped. */
export const KIND_OF_DISTRICT: Readonly<Record<string, ListingKind>> = {
  mercadito: 'product',
  campo: 'product',
  hogar: 'property',
  work: 'job',
  services: 'service',
  salud: 'service',
  yavayago: 'business',
  negocios: 'business',
  movilidad: 'transport',
  community: 'community',
  barrio: 'community',
  diaspora: 'community',
  aprender: 'education',
  animals: 'animal',
  sanctuary: 'place',
};

/** Districts whose items only signed-in members may see (the server enforces it; this only labels it). */
const MEMBERS_ONLY = new Set(['community', 'services']);

/** Feeds whose detail line is the item's price or pay, as the server formatted it. */
const PRICE_LINE = new Set(['mercadito', 'work']);
/** Feeds whose detail line is the start of the post's own text. */
const BODY_LINE = new Set(['community']);

export const kindOf = (district: string): ListingKind => KIND_OF_DISTRICT[district] ?? 'other';

const MINOR_PER_MAJOR = 100;

/** A stored amount, written for reading; Intl may be missing on an old engine, so it falls back to plain digits. */
export function priceText(minor: number, currency: string, locale = 'es'): string {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(minor / MINOR_PER_MAJOR);
  } catch {
    return `${currency} ${Math.round(minor / MINOR_PER_MAJOR)}`;
  }
}

/** A server path as an absolute address; absolute addresses pass through. */
export function absolute(base: string, path: string | null | undefined): string | null {
  if (!path) return null;
  // An address with its own scheme: matches "https://yavaya.lat/media/a1" and "http://x", rejects "/media/a1".
  // Try it: https://regex101.com/?regex=%5Ehttps%3F%3A%5C%2F%5C%2F&testString=https%3A%2F%2Fyavaya.lat%2Fmedia%2Fa1
  if (/^https?:\/\//.test(path)) return path;
  // One trailing slash of the base: matches the "/" ending "https://yavaya.lat/", nothing in "https://yavaya.lat".
  // Try it: https://regex101.com/?regex=%5C%2F%24&testString=https%3A%2F%2Fyavaya.lat%2F
  const root = base.replace(/\/$/, '');
  // One leading slash of the path: matches the "/" starting "/media/a1", nothing in "media/a1".
  // Try it: https://regex101.com/?regex=%5E%5C%2F&testString=%2Fmedia%2Fa1
  return `${root}/${path.replace(/^\//, '')}`;
}

const openAction = (path: string): ListingAction => ({ kind: 'open', label: 'Ver', path, needs: 'none' });

/** A district feed's item (business/feed.ts) as a listing. */
export function fromFeed(district: string, item: FeedItem): Listing {
  const priced = PRICE_LINE.has(district) && item.detail.trim().length > 0;
  return {
    key: item.path,
    kind: kindOf(district),
    district,
    title: item.title,
    summary: item.detail,
    description: BODY_LINE.has(district) ? item.detail : null,
    media: item.image ? [{ kind: 'photo', uri: item.image }] : [],
    price: priced ? { text: item.detail, minor: null, currency: null } : null,
    location: item.place,
    actions: [openAction(item.path)],
    permissions: { view: MEMBERS_ONLY.has(district) ? 'members' : 'public', act: 'member' },
    model3d: null,
    source: { path: item.path, via: 'feed' },
  };
}

/** What Roxi's search returns for one result (platform: /api/roxi/search). */
export type RoxiCard = {
  title: string;
  detail: string;
  url: string;
  scope?: string;
  image?: string | null;
  price?: { minor: number; currency: string } | null;
  place?: string | null;
};

/** The district a page belongs to, from its path ('/mercadito/abc' → 'mercadito'). */
export const districtOfPath = (path: string): string => path.split('/').filter(Boolean)[0] ?? '';

/** One of Roxi's results as a listing; `base` turns the server's media paths into addresses. */
export function fromRoxi(card: RoxiCard, base: string): Listing {
  const district = card.scope || districtOfPath(card.url);
  const image = absolute(base, card.image);
  const price = card.price && Number.isFinite(card.price.minor) && card.price.currency
    ? { text: priceText(card.price.minor, card.price.currency), minor: card.price.minor, currency: card.price.currency }
    : null;
  return {
    key: card.url,
    kind: kindOf(district),
    district,
    title: card.title,
    summary: card.detail,
    description: null,
    media: image ? [{ kind: 'photo', uri: image }] : [],
    price,
    location: card.place ?? null,
    actions: [openAction(card.url)],
    permissions: { view: MEMBERS_ONLY.has(district) ? 'members' : 'public', act: 'member' },
    model3d: null,
    source: { path: card.url, via: 'roxi' },
  };
}

/**
 * How one listing is presented. `model` only for a model that exists; a
 * generated model carries the words that say so. `depth` builds a dimensional
 * view from the listing's own photos. `card` is text, for listings without either.
 */
export type Presentation =
  | { mode: 'model'; model: Model3D; disclosure: string | null }
  | { mode: 'depth'; photos: Media[] }
  | { mode: 'card' };

export const GENERATED_DISCLOSURE = 'Ilustración generada por IA. No es el artículo publicado.';

export function presentationOf(listing: Listing): Presentation {
  if (listing.model3d) {
    return { mode: 'model', model: listing.model3d, disclosure: listing.model3d.provenance === 'generated' ? GENERATED_DISCLOSURE : null };
  }
  if (listing.media.length > 0) return { mode: 'depth', photos: listing.media };
  return { mode: 'card' };
}

/**
 * Listings that can honestly be compared on price: amounts the server sent,
 * in one currency. Cheapest first. A text-only price (a pay line, a feed's
 * formatted price) is shown but never ranked: ranking it would mean reading
 * numbers out of words.
 */
/** A comparison needs at least two. */
const PAIR = 2;

export function comparable(listings: readonly Listing[]): { currency: string; ranked: Listing[] } | null {
  const priced = listings.filter((l) => l.price?.minor != null && l.price.currency);
  if (priced.length < PAIR) return null;
  const currency = priced[0].price!.currency!;
  if (!priced.every((l) => l.price!.currency === currency)) return null;
  return { currency, ranked: [...priced].sort((a, b) => a.price!.minor! - b.price!.minor!) };
}

/** What Roxi does with a set of results: nothing found, bring one forward, line several up, or compare them. */
export type Plan = { act: 'empty' } | { act: 'present'; focus: Listing } | { act: 'line-up'; listings: Listing[] } | { act: 'compare'; ranked: Listing[]; currency: string };

const ONE = 1;

export function planFor(listings: readonly Listing[]): Plan {
  if (listings.length === 0) return { act: 'empty' };
  if (listings.length === ONE) return { act: 'present', focus: listings[0] };
  const c = comparable(listings);
  if (c && c.ranked.length === listings.length) return { act: 'compare', ranked: c.ranked, currency: c.currency };
  return { act: 'line-up', listings: [...listings] };
}
