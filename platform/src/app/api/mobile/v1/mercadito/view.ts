import type { ListingDetail } from '@/server/domains/mercadito/service';
import { OPEN_STATUSES, PUBLIC_STATUSES, whatsappLink } from '@/server/domains/mercadito/rules';
import { money } from '../money';

/**
 * One Mercadito listing as the app's own listing screen shows it. Every rule here is the
 * listing page's (src/app/mercadito/[id]/page.tsx), so the app never shows more than the
 * website: who may see it, and when the seller's WhatsApp is offered.
 */
export type AppListing = {
  id: string;
  title: string;
  description: string;
  price: string;
  category: string;
  condition: string;
  status: string;
  place: string;
  placeTrail: string[];
  featured: boolean;
  photos: string[];
  seller: { displayName: string; yayId: string; memberSince: string; phoneVerified: boolean };
  /** "Padrino del barrio": the neighbour it is sold for. The contact button reaches them when they left a number. */
  behalf: string | null;
  /** The listing's page, for sharing. */
  url: string;
  /** Whose screen this is: the seller's own listing shows "manage", never "contact". */
  own: boolean;
  /** How to reach the seller: a WhatsApp link, a request to sign in first, or nothing. */
  contact: { kind: 'whatsapp'; href: string } | { kind: 'sign_in' } | null;
};

export type Viewer = { userId: string | null; canModerate: boolean };

type Words = {
  /** Already translated: the category and condition names, and the message the buyer sends. */
  category: string;
  condition: string;
  contactMessage: (title: string, url: string) => string;
};

/** The listing page's visibility: live listings for everyone, others for their seller and moderators. */
export function visibleTo(listing: Pick<ListingDetail, 'status' | 'seller'>, viewer: Viewer): boolean {
  if ((PUBLIC_STATUSES as readonly string[]).includes(listing.status)) return true;
  if (!viewer.userId) return false;
  return listing.seller.userId === viewer.userId || viewer.canModerate;
}

/** The page's contact rule: not on your own listing, only while open, members only, only if the seller left WhatsApp. */
function contactFor(listing: ListingDetail, viewer: Viewer, message: string): AppListing['contact'] {
  if (listing.seller.userId === viewer.userId) return null;
  if (!(OPEN_STATUSES as readonly string[]).includes(listing.status)) return null;
  if (!viewer.userId) return { kind: 'sign_in' };
  return listing.seller.whatsappE164 ? { kind: 'whatsapp', href: whatsappLink(listing.seller.whatsappE164, message) } : null;
}

export function appListing(listing: ListingDetail, viewer: Viewer, base: string, locale: string, words: Words): AppListing {
  const url = `${base}/mercadito/${listing.id}`;
  return {
    id: listing.id,
    title: listing.title,
    description: listing.description,
    price: money(listing.priceMinor, listing.currencyCode, locale),
    category: words.category,
    condition: words.condition,
    status: listing.status,
    place: listing.placeName,
    placeTrail: listing.placeTrail,
    featured: listing.featured,
    photos: listing.photos.map((photo) => `${base}/media/${photo.mediaId}`),
    seller: {
      displayName: listing.seller.displayName,
      yayId: listing.seller.yayId,
      memberSince: listing.seller.memberSince.toISOString(),
      phoneVerified: listing.seller.phoneVerified,
    },
    behalf: listing.behalfName,
    url,
    own: listing.seller.userId === viewer.userId,
    contact: contactFor(listing, viewer, words.contactMessage(listing.title, url)),
  };
}
