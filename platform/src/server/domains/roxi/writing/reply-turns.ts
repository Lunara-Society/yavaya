import 'server-only';
import { createTranslator } from '@/i18n';
import type { Executor } from '@/server/db/client';
import { sayHour } from '@/server/domains/near/hour';
import { dayAt, sayDay, TURN_BOOK, TURN_PAGE } from '@/server/domains/turns/base';
import { shopsNear, todayOf, turnsOf } from '@/server/domains/turns/customer';
import { agendaOf } from '@/server/domains/turns/shop';
import { intlLocale } from '@/ui/mercadito/format';
import { placeCode } from '../service';
import { memberPlace } from '../world';
import { NOTHING, type Reply, type Who } from './reply-known';
import type { Say } from './talk';

/** Turns by appointment (docs/TURNS.md). She finds who takes them, says which ones they have, and fills in the sheet of whoever works that way. */
const SHOWN = 5;
export async function answerTurn(executor: Executor, say: Extract<Say, { do: 'turn' }>, { locale, member, now, place: from }: Who): Promise<Reply> {
  const t = createTranslator(locale);
  const lang = intlLocale(locale);
  if (say.how === 'offer') {
    // What they said goes after the "#": it reaches no server until they press the button of the sheet.
    const href = member ? `${TURN_BOOK}${say.told ? `#${new URLSearchParams({ dice: say.said })}` : ''}` : from === 'web' ? `/register?next=${TURN_BOOK}` : TURN_BOOK;
    return { ...NOTHING, lines: [t(member && say.told ? 'turns.say.offer_read' : 'turns.say.offer')], links: [{ label: t('turns.say.offer_go'), href, strong: true }] };
  }
  if (say.how === 'mine') {
    if (!member) return { ...NOTHING, lines: [t('turns.say.theirs_none')], links: [{ label: t('turns.say.theirs_open'), href: `${TURN_PAGE}#mios`, strong: true }] };
    const [mine, theirs] = await Promise.all([agendaOf(executor, member.userId, now), turnsOf(executor, member.userId, now)]);
    const today = mine ? await todayOf(executor, mine.agenda, mine.timeZone, now) : [];
    // Without names: somebody may be looking at the same screen.
    const shop = mine ? [t(!today.length ? 'turns.say.have_none' : today.length === 1 ? 'turns.say.have_one' : 'turns.say.have', { n: today.length })] : [];
    const lines = [...shop, ...(theirs.length ? [t('turns.say.theirs')] : mine ? [] : [t('turns.say.theirs_none')])];
    const rows = [...today.slice(0, SHOWN).map((one) => ({ label: one.service, amount: sayHour(one.startsAt, mine!.timeZone, lang) })), ...theirs.slice(0, SHOWN).map((one) => ({ label: `${one.service} · ${one.shop.name}`, amount: `${sayDay(one.startsAt, one.timeZone, locale)}, ${sayHour(one.startsAt, one.timeZone, lang)}` }))];
    return { ...NOTHING, lines, ...(rows.length ? { rows } : {}), links: [...(mine ? [{ label: t('turns.say.book'), href: TURN_BOOK, strong: true as const }] : []), ...(theirs.length || !mine ? [{ label: t('turns.say.theirs_open'), href: `${TURN_PAGE}#mios`, ...(mine ? {} : { strong: true as const }) }] : [])] };
  }
  const town = say.place ? await placeCode(executor, say.place, locale) : member ? await memberPlace(executor, member.userId) : null;
  const found = await shopsNear(executor, { viewerId: member?.userId ?? null, now, ...(town ? { placeCode: town.code } : {}), ...(say.trade ? { trade: say.trade } : {}) });
  const where = town ? t('turns.say.in', { place: town.name }) : '';
  const page = `${TURN_PAGE}${say.trade || town ? `?${new URLSearchParams({ ...(town ? { en: town.code } : {}), ...(say.trade ? { o: say.trade } : {}) })}` : ''}`;
  if (!found.length) return { ...NOTHING, lines: [t('turns.say.none', { place: where })], links: [{ label: t('turns.say.services'), href: '/services/new', strong: true }, { label: t('turns.say.open'), href: TURN_PAGE }] };
  return {
    ...NOTHING, lines: [t('turns.say.find', { place: where })],
    found: found.slice(0, SHOWN).map((shop) => ({ title: shop.name, detail: [t(`turns.trade.${shop.trade}`), shop.place, shop.next ? t('turns.next', { day: dayAt(shop.next, shop.timeZone) === dayAt(now, shop.timeZone) ? t('turns.pick.today').toLocaleLowerCase(locale) : sayDay(shop.next, shop.timeZone, locale), hour: sayHour(shop.next, shop.timeZone, lang) }) : t('turns.next_none')].join(' · '), url: `${TURN_PAGE}/${shop.slug}` })),
    links: [{ label: t('turns.say.open'), href: page, strong: true }],
  };
}
