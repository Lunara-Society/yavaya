import { db } from '@/server/db/client';
import { MIRADOR_RULES } from '@/config/business-rules';
import { siteUrl } from '@/server/seo';
import { miradorOpen } from '@/server/domains/mirador/access';
import { linkChoices } from '@/server/domains/mirador/links';
import { sellerListings } from '@/server/domains/mercadito/service';
import { money } from '../money';
import { forMember } from '../member';

export const dynamic = 'force-dynamic';

/**
 * What the app needs before it films something to sell (docs/mirador/README.md, "From the app"): whether
 * Mirador is open to this member, how long and how heavy a video may be, and what of their own it can
 * point at. The video itself goes through Mirador's own upload routes, the same as from the website.
 */
export const GET = forMember(async ({ userId, locale }) => {
  const limits = { least: MIRADOR_RULES.minDurationSeconds, most: MIRADOR_RULES.maxDurationSeconds, bytes: MIRADOR_RULES.maxUploadBytes, words: MIRADOR_RULES.captionMaxLength };
  if (!(await miradorOpen(db(), userId))) return { open: false, limits, links: [] };
  const [choices, listings] = await Promise.all([linkChoices(db(), userId), sellerListings(db(), userId, locale, { publicOnly: true })]);
  const cards = new Map(listings.map((card) => [card.id, card]));
  return {
    open: true,
    limits,
    links: choices.map((choice) => {
      const card = choice.type === 'mercadito_listing' ? cards.get(choice.id) : undefined;
      return {
        type: choice.type,
        id: choice.id,
        title: choice.title,
        price: card ? money(card.priceMinor, card.currencyCode, locale) : null,
        image: card?.coverMediaId ? `${siteUrl()}/media/${card.coverMediaId}` : null,
      };
    }),
  };
});
