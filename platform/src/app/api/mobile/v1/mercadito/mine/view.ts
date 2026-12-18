import type { ListingCard } from '@/server/domains/mercadito/service';
import { nextRenewalAt } from '@/server/domains/mercadito/service';
import { money } from '../../money';

/**
 * What a seller can do to one of their own listings, from the app's "Mis anuncios". The same
 * transitions the domain service allows (closeListing, setReserved, renewListing): offering a
 * button the server would refuse is the "control that leads nowhere" CLAUDE.md forbids.
 */
export type OwnAction = 'sold' | 'reserve' | 'unreserve' | 'withdraw' | 'renew';

export type OwnListing = {
  id: string;
  title: string;
  price: string;
  status: string;
  /** The status in the member's words, from the dictionary. */
  statusLabel: string;
  place: string;
  image: string | null;
  featured: boolean;
  publishedAt: string;
  renewedAt: string | null;
  /** When "Renovar" opens again, if the cooldown is still running; null when it may be renewed now or never. */
  renewableAt: string | null;
  actions: OwnAction[];
  /** The website's edit page, opened inside the app: photos and text are edited there. */
  editPath: string | null;
};

/** cost is null while renewing has no price set: the website then hides "Renovar", and so does the app. */
export type RenewRules = { cost: number | null; cooldownHours: number };

export function ownListing(card: ListingCard, rules: RenewRules, now: Date, base: string, locale: string, statusLabel: string): OwnListing {
  const open = card.status === 'published' || card.status === 'reserved';
  const actions: OwnAction[] = [];
  if (open) actions.push('sold');
  if (card.status === 'published') actions.push('reserve');
  if (card.status === 'reserved') actions.push('unreserve');
  let renewableAt: string | null = null;
  if (card.status === 'published' && rules.cost !== null) {
    const next = nextRenewalAt(card, rules.cooldownHours);
    if (next.getTime() <= now.getTime()) actions.push('renew');
    else renewableAt = next.toISOString();
  }
  if (open) actions.push('withdraw');
  return {
    id: card.id,
    title: card.title,
    price: money(card.priceMinor, card.currencyCode, locale),
    status: card.status,
    statusLabel,
    place: card.placeName,
    image: card.coverMediaId ? `${base}/media/${card.coverMediaId}` : null,
    featured: card.featured,
    publishedAt: card.publishedAt.toISOString(),
    renewedAt: card.renewedAt?.toISOString() ?? null,
    renewableAt,
    actions,
    editPath: open ? `/mercadito/${card.id}/edit` : null,
  };
}
