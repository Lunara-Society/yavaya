import 'server-only';
import { createTranslator } from '@/i18n';
import type { Executor } from '@/server/db/client';
import { sayHour } from '@/server/domains/near/hour';
import { listToday } from '@/server/domains/today/service';
import { formatLocalPrice, intlLocale } from '@/ui/mercadito/format';
import { memberPlace } from '../world';
import { joinLinks, NOTHING, type Reply, type Who } from './reply-known';
import type { Say } from './talk';

/** Work and food for today (docs/TODAY.md). She prepares the notice; whoever wrote it looks at it and puts it up. */
const PAGE = '/hoy';
const SHOWN = 4;

export async function answerToday(executor: Executor, { said }: Extract<Say, { do: 'today' }>, { locale, member, now, timeZone, place: from }: Who): Promise<Reply> {
  const t = createTranslator(locale);
  if (said.how === 'put') {
    // After the "#": it never reaches a server until they press the button themselves.
    const given = new URLSearchParams({ k: said.kind, ...(said.title ? { t: said.title } : {}), ...(said.amount ? { p: said.amount } : {}), ...(said.until ? { h: said.until } : {}) });
    const lines = [t(`today.say.put_${said.kind}`), ...(said.title ? [`«${said.title}»`] : [])];
    return { ...NOTHING, lines, small: t('today.say.rings'), links: [{ label: t('today.say.open_put'), href: `${PAGE}#${given.toString()}`, strong: true }, ...(from === 'web' && !member ? joinLinks(locale).slice(1) : [])] };
  }
  const town = member ? await memberPlace(executor, member.userId) : null;
  const found = await listToday(executor, { viewerId: member?.userId ?? null, kind: said.kind, now, ...(town ? { placeCode: town.code } : {}) });
  const where = town ? t('today.say.in', { place: town.name }) : '';
  const open = { label: t('today.say.open'), href: PAGE, strong: true as const };
  if (!found.length) return { ...NOTHING, lines: [t('today.say.none', { what: t(`today.say.what_${said.kind}`), place: where }), t('today.say.tell')], links: [open] };
  return {
    ...NOTHING, lines: [t('today.say.found', { place: where })],
    found: found.slice(0, SHOWN).map((one) => ({ title: one.title, detail: [formatLocalPrice(one.amountMinor, one.currency, locale), one.place, t('today.until', { hour: sayHour(one.untilAt, timeZone, intlLocale(locale)) })].join(' · '), url: `${PAGE}#${one.id}` })),
    links: [open],
  };
}
