import 'server-only';
import { BUSINESS_PLANS as P, MERCADITO_RULES } from '@/config/business-rules';
import { createTranslator } from '@/i18n';
import type { Executor } from '@/server/db/client';
import { offerOf, PLANS_PAGE } from '@/server/domains/plans/base';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { NOTHING, type Reply, type Who } from './reply-known';

/** What Yavaya does for a business (docs/PLANS-BUSINESS.md): what is free first, then what it costs to have it done. She never writes anybody down: the page does. */
export async function answerPlans(executor: Executor, country: string | undefined, { locale, member, now }: Who): Promise<Reply> {
  const t = createTranslator(locale);
  const offer = await offerOf(executor, now);
  const money = (minor: number) => formatLocalPrice(minor, P.currency, locale);
  const { image, video } = P.gives.normal;
  return {
    ...NOTHING,
    lines: [
      t('plans.say.free', { ads: MERCADITO_RULES.freeOpenListings }),
      `${t('plans.say.done', { image, video })} ${offer.open ? t('plans.say.founder', { days: P.founder.freeDays, price: money(P.founder.priceMinor), zero: money(0) }) : t('plans.say.normal', { price: money(P.normal.priceMinor) })}`,
      ...(country && country !== P.country ? [t('plans.say.nicaragua')] : []),
    ],
    links: [{ label: t('plans.say.see'), href: PLANS_PAGE, strong: true }, { label: t('plans.say.self'), href: member ? '/mi-negocio' : '/register?next=/mi-negocio' }],
  };
}
