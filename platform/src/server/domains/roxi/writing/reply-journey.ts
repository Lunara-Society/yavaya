import 'server-only';
import { NEAR_RULES } from '@/config/business-rules';
import { createTranslator } from '@/i18n';
import { db, type Executor } from '@/server/db/client';
import { hourToCome, sayHour } from '@/server/domains/near/hour';
import { arrive, beginJourney, moreTime, myLink, myNear, nearAvailable, peopleOf, sayWell, stopJourney } from '@/server/domains/near/service';
import { isDomainError } from '@/server/errors';
import type { MessageKey } from '@/i18n';
import { intlLocale } from '@/ui/mercadito/format';
import type { Trip } from './journey';
import { joinLinks, NOTHING, type Reply, type Who } from './reply';
import type { Say } from './talk';
import { capital } from './text';

/** Arriving well, in the conversation (docs/NEAR.md). Nobody is told anything before the traveller says yes. */
const PAGE = '/llego';
const MINUTE = 60_000;
const NAMED = 3;
const HALF_DAY = 12;

/** "A las 6", said at two in the afternoon, is six in the evening; said at three in the morning, it is six in the morning. */
function dueOf({ hour, next, minutes }: Trip, now: Date, timeZone: string): Date | null {
  if (minutes) return new Date(now.getTime() + minutes * MINUTE);
  if (!hour) return null;
  const first = hourToCome(hour, timeZone, now);
  const [h, m] = hour.split(':');
  const other = next ? hourToCome(`${(Number(h) + HALF_DAY) % (HALF_DAY * 2)}:${m}`, timeZone, now) : null;
  return other && first && other < first ? other : first;
}

export async function answerJourney(executor: Executor, say: Extract<Say, { do: 'journey' | 'ask_journey' }>, { locale, place: from, member, now, timeZone }: Who): Promise<Reply> {
  const t = createTranslator(locale);
  const page = { label: t('near.say.open'), href: PAGE, strong: true as const };
  if (say.do === 'ask_journey') return { ...NOTHING, lines: [say.again ? t('near.say.again') : '', t(`near.say.${say.what}`)].filter(Boolean) };
  const { order } = say;
  if (order.how === 'follow') return { ...NOTHING, lines: [t('near.say.follow')], links: from === 'web' && member ? [page] : [] };
  if (from !== 'web') return { ...NOTHING, lines: [t('near.say.here')], links: [{ ...page, label: t('near.title') }] };
  if (!member || !nearAvailable()) return { ...NOTHING, lines: [t(member ? 'near.error.unavailable' : 'near.say.account')], links: member ? [] : joinLinks(locale) };
  const { userId } = member;
  const hour = (at: Date) => sayHour(at, timeZone, intlLocale(locale));
  const share = (link: string, trip?: { place: string; at: Date }) => ({ label: t('near.share'), href: `https://wa.me/?text=${encodeURIComponent(trip ? t('near.share_text', { place: trip.place, hour: hour(trip.at), link }) : t('near.share_plain', { link }))}`, strong: true as const });
  const names = (people: ReadonlyArray<{ name: string }>) => (people.length && people.length <= NAMED ? new Intl.ListFormat(intlLocale(locale), { type: 'conjunction' }).format(people.map(({ name }) => name)) : t('near.say.your_people'));
  try {
    switch (order.how) {
      case 'start': {
        const dueAt = dueOf(order, now, timeZone);
        const place = capital(order.place ?? '');
        if (!dueAt) return { ...NOTHING, lines: [t('near.say.when')] };
        if (!say.sure) return { ...NOTHING, lines: [t('near.say.sure'), t('near.say.plan', { place, hour: hour(dueAt), minutes: NEAR_RULES.graceMinutes, who: names(await peopleOf(executor, userId)) })], small: t('near.say.small'), chips: [t('near.say.yes'), t('near.say.no')] };
        const { people, link, journey } = await db().transaction((tx) => beginJourney(tx, userId, { place, dueAt }, now));
        return { ...NOTHING, lines: [t('near.say.gone', { hour: hour(journey.dueAt) }), people.length ? t('near.say.told', { who: names(people) }) : t('near.say.nobody')], small: t('near.say.small'), alert: true, links: [share(link, { place, at: journey.dueAt }), { ...page, strong: undefined }] };
      }
      case 'arrived': {
        const done = await db().transaction((tx) => arrive(tx, userId, now));
        return { ...NOTHING, lines: [t(!done ? 'near.say.no_journey' : done.told ? 'near.say.arrived' : 'near.say.arrived_alone')] };
      }
      case 'more': {
        const until = await db().transaction((tx) => moreTime(tx, userId, now));
        return { ...NOTHING, lines: [until ? t('near.say.more', { hour: hour(until) }) : t('near.say.none')], links: until ? [page] : [] };
      }
      case 'stop': return { ...NOTHING, lines: [t((await db().transaction((tx) => stopJourney(tx, userId, now))) ? 'near.say.stopped' : 'near.say.none')] };
      case 'well': {
        const { told } = await db().transaction((tx) => sayWell(tx, userId, now));
        return told ? { ...NOTHING, lines: [t('near.say.well')] } : { ...NOTHING, lines: [t('near.say.well_alone')], links: [share(await myLink(db(), userId))] };
      }
      case 'whose': {
        const { following } = await myNear(executor, userId, now);
        if (!following.length) return { ...NOTHING, lines: [t('near.say.nobody_theirs')] };
        const about = (one: (typeof following)[number]): string => {
          const { journey } = one;
          if (journey && journey.state !== 'arrived') return t(journey.state === 'late' ? 'near.notify.late_body' : 'near.link.due', { place: journey.place, hour: hour(journey.dueAt) });
          if (one.asked) return t('near.asked_at', { hour: hour(one.asked) });
          if (journey?.closedAt) return t('near.link.arrived_body', { place: journey.place, hour: hour(journey.closedAt) });
          return one.okAt ? t('near.ok_at', { hour: hour(one.okAt) }) : t('near.quiet');
        };
        return { ...NOTHING, lines: following.map((one) => `${one.name}. ${about(one)}`), links: [page] };
      }
    }
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    return { ...NOTHING, lines: [t(error.messageKey as MessageKey)], links: [page] };
  }
}
