import 'server-only';
import { writingWords } from '@/i18n/writing';
import { db } from '@/server/db/client';
import type { Executor } from '@/server/db/client';
import { formatLocalPrice, intlLocale } from '@/ui/mercadito/format';
import { monthName, priceWords } from '@/i18n/prices';
import { estimate } from '../../prices/estimate';
import { monthOfMost, pricesOf } from '../../prices/service';
import { isPayCountry, PAY_CURRENCY } from '../guides/pay';
import { itemsAvailable } from '../items';
import { keepList, memberList } from '../list';
import { memberClock } from '../world';
import { applyList, NO_LIST, total, usual, type Changed, type List } from './list';
import { NOTHING, type Reply, type Who } from './reply';
import type { Say } from './talk';

/**
 * The shopping list in the conversation. A member's is on the server, sealed, and the same on all of their telephones; that
 * of whoever has no account came with the message, goes back changed with the answer, and is kept nowhere here.
 */
const PAGE = '/roxi/lista';
const small = (what: string): string => what[0]!.toLocaleLowerCase('es') + what.slice(1);
const USUAL_SHOWN = 3;
/** "Unos C$186": an estimate with cents would look like a bill. */
const roughly = (cents: number): number => (cents >= 1000 ? Math.round(cents / 100) * 100 : cents);

export async function answerList(executor: Executor, say: Extract<Say, { do: 'list' }> & { country?: string }, { locale, place, member, list: theirs, now }: Who): Promise<Reply> {
  const { list: words } = writingWords(locale);
  const open = { label: words.open, href: PAGE, strong: true as const };
  if (place !== 'web') return { ...NOTHING, lines: [words.here], links: [open] };
  const { order } = say;
  const saves = member && itemsAvailable();
  let changed: Changed = applyList(theirs ?? NO_LIST, order);
  let version: number | undefined;
  if (saves && order.how === 'show') { const kept = await memberList(executor, member.userId); changed = applyList(kept.list, order); version = kept.version; }
  else if (saves) {
    const kept = await keepList(db(), member.userId, (before) => { changed = applyList(before, order); return changed.list; });
    version = kept.version;
  }
  const list: List = changed.list;
  const all = (things: readonly string[]) => new Intl.ListFormat(intlLocale(locale), { type: 'conjunction' }).format(things.map(small));
  const local = member ? (await memberClock(executor, member.userId, now)).currency : isPayCountry(say.country) ? PAY_CURRENCY[say.country] : null;
  const money = (value: number) => (local ? formatLocalPrice(Math.round(value * 100), local, locale) : new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 2 }).format(value));
  const left = list.things.filter(({ done }) => !done).length;
  const [did, missed] = [changed.did, changed.missed];
  const said: Record<typeof order.how, string> = { add: did.length ? words.added(all(did)) : '', got: did.length ? words.got(all(did)) : '', take: did.length ? words.took(all(did)) : '', price: did.length ? words.priced : '', show: '', empty: words.emptied, tidy: words.tidied };
  const sum = total(list.things);
  const again = usual(list, USUAL_SHOWN);
  const empty = !list.things.length;
  const official = say.country && !empty && ['show', 'add'].includes(order.how) ? (await pricesOf(executor, say.country, now)).prices.filter(({ kind, currency }) => kind === 'shop' && (!local || currency === local)) : [];
  const about = estimate(list.things, official);
  const costs = priceWords(locale).list;
  return {
    ...NOTHING,
    lines: [
      said[order.how], missed.length ? words.missed(all(missed)) : '',
      empty && order.how === 'show' ? words.empty : '',
      !empty && order.how !== 'add' ? words.count(left) : '', !empty && sum && ['price', 'got', 'show'].includes(order.how) ? words.sum(money(sum)) : '',
      about ? [costs.about(formatLocalPrice(roughly(about.total), official[0]!.currency, locale), monthName(monthOfMost(official), locale, now)), about.counted < about.all ? costs.some(about.counted, about.all) : ''].filter(Boolean).join(' ') : '',
      order.how === 'add' ? words.more : '',
    ].filter(Boolean),
    ...(about?.guessed ? { small: costs.one } : {}),
    list: { ...list, ...(version === undefined ? {} : { version }) },
    links: [open],
    chips: order.how === 'add' || empty ? again.map((what) => words.put(small(what))) : [],
  };
}
