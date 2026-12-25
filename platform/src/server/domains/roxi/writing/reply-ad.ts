import 'server-only';
import { MERCADITO_RULES } from '@/config/business-rules';
import { createTranslator } from '@/i18n';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { LISTING_CONDITIONS, type ListingCondition } from '@/server/domains/mercadito/rules';
import { formatLocalPrice, intlLocale } from '@/ui/mercadito/format';
import { isPayCountry, PAY_CURRENCY } from '../guides/pay';
import { roxiPriceCheck } from '../service';
import { categoryOf } from './ad';
import { called } from './called';
import { moneyOf } from './money';
import { NOTHING, type Reply, type Who } from './reply';
import type { Say } from './talk';

/**
 * The ad she writes with somebody. It never leaves her as an ad: it is a link to a page of ours with the words after the
 * "#", which no server sees (ui/mercadito/ready.ts). There the seller adds the photo and the town, and publishes.
 */
const READY = '/mercadito/listo?de=roxi';
const small = (what: string): string => (what ? what[0]!.toLocaleLowerCase('es') + what.slice(1) : '');
/** One full stop at the end. Matches the "." of "raya."; rejects "raya". Tester: https://regex101.com/?flavor=javascript&regex=%5B.%5Cs%5D%2B%24 */
const LAST_STOP = /[.\s]+$/;

export async function answerAd(executor: Executor, say: Extract<Say, { do: 'ask_ad' | 'ad' | 'no_ad' }> & { country?: string }, { locale }: Who): Promise<Reply> {
  const t = createTranslator(locale);
  const { ad: words, asked, guide } = writingWords(locale);
  const more = { label: guide.more, href: '/roxi/guias/sell' };
  if (say.do === 'no_ad') return { ...NOTHING, lines: [words.refused] };
  const { ad } = say;
  const local = isPayCountry(say.country) ? PAY_CURRENCY[say.country] : null;
  // Without a currency said, the one of where they are; without either, the number alone.
  const currency = ad.price ? moneyOf(ad.currency, local) : undefined;
  const amount = ad.price ? (currency ? formatLocalPrice(Math.round(Number(ad.price) * 100), currency, locale) : new Intl.NumberFormat(intlLocale(locale)).format(Number(ad.price))) : '';
  const price = amount && `${amount}${ad.per ? ` ${ad.per}` : ''}`;
  const named = (condition: ListingCondition) => t(`mercadito.condition.${condition}`);
  const similar = async (): Promise<string | null> => {
    for (const query of called(ad.what ?? '')) {
      const answer = await roxiPriceCheck(executor, { locale, query, place: ad.place });
      if (answer.enough) return words.similar(answer.low, answer.high);
    }
    return null;
  };

  if (say.do === 'ask_ad') {
    const { slot, again, first, help } = say;
    const known = [ad.what, price, ad.condition && named(ad.condition).toLowerCase(), ad.place].filter(Boolean).join(', ');
    const near = slot === 'price' ? await similar() : null;
    return {
      ...NOTHING,
      lines: [again ? asked.again : first && known ? words.soFar(known) : '', near ?? (help ? words.noSimilar : ''), words.ask[slot]].filter(Boolean),
      chips: slot === 'price' ? [...(near || help ? [] : [words.howMuch]), words.later] : slot === 'condition' ? LISTING_CONDITIONS.filter((one) => one !== 'not_applicable').map(named) : slot === 'more' ? [words.nothing] : [],
      links: slot === 'what' ? [more] : [],
    };
  }

  const category = categoryOf(ad);
  const what = ad.what ?? '';
  const full = ad.rent ? words.forRent(what) : what;
  const condition = ad.condition ?? 'not_applicable';
  const title = (full.length < MERCADITO_RULES.titleMinLength && ad.condition ? `${full}, ${named(condition).toLowerCase()}` : full).slice(0, MERCADITO_RULES.titleMaxLength);
  const text = [
    (ad.rent ? words.rents : category === 'services' ? words.offers : words.sells)(small(what)), ad.condition && words.condition(named(condition).toLowerCase()),
    ad.more && `${ad.more.replace(LAST_STOP, '')}.`, ad.per && words.per(ad.per), ad.place && words.at(ad.place),
  ].filter(Boolean).join(' ');
  const hash = new URLSearchParams({ t: title, ...(ad.price ? { p: ad.price } : {}), ...(currency ? { m: currency } : {}), c: category, e: condition, d: text }).toString();
  return {
    ...NOTHING,
    lines: [words.ready],
    ad: { title, price: price || words.noPrice, facts: [t(`mercadito.category.${category}`), ad.condition && named(ad.condition), ad.place].filter(Boolean).join(' · '), text },
    small: `${words.yours} ${words.fix}`,
    links: [{ label: words.open, href: `${READY}#${hash}`, strong: true }, more],
  };
}
