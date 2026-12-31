import 'server-only';
import { TOGETHER_RULES } from '@/config/business-rules';
import { createTranslator } from '@/i18n';
import type { Executor } from '@/server/db/client';
import { costOf, portionOf } from '@/server/domains/together/parts';
import { listBuys, TOGETHER_PAGE } from '@/server/domains/together/service';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { memberPlace } from '../world';
import { joinLinks, NOTHING, type Reply, type Who } from './reply-known';
import type { Say } from './talk';

/** A whole sack between several neighbours (docs/TOGETHER.md). She prepares it; whoever wrote it looks at it and puts it up. */
const SHOWN = 4;

export async function answerTogether(executor: Executor, { said }: Extract<Say, { do: 'together' }>, { locale, member, now, place: from }: Who): Promise<Reply> {
  const t = createTranslator(locale);
  if (said.how === 'put') {
    const parts = said.parts && said.parts >= TOGETHER_RULES.partsMin && said.parts <= TOGETHER_RULES.partsMax ? said.parts : undefined;
    // After the "#": it never reaches a server until they press the button themselves.
    const given = new URLSearchParams({ t: said.title, ...(said.total ? { p: said.total } : {}), ...(parts ? { n: String(parts) } : {}) });
    const portion = parts ? portionOf(said.title, parts) : null;
    const what = portion ? t(portion.each === 1 ? `together.unit.${portion.unit}_one` : `together.unit.${portion.unit}`, { n: portion.each }) : '';
    // In the money of whoever writes it is not known here: they see the sign on the page.
    const amount = parts && said.total ? new Intl.NumberFormat(locale === 'es' ? 'es-NI' : 'en-US', { maximumFractionDigits: 2 }).format(costOf(Number(said.total) * 100, parts) / 100) : '';
    const sum = !parts ? [] : what && amount ? [t('together.say.each_both', { n: parts, what, amount })] : what ? [t('together.say.each', { n: parts, what })] : amount ? [t('together.say.each_pay', { n: parts, amount })] : [];
    return { ...NOTHING, lines: [t('together.say.put'), `«${said.title}»`, ...sum], small: t('together.say.rings'), links: [{ label: t('together.say.open_put'), href: `${TOGETHER_PAGE}#${given.toString()}`, strong: true }, ...(from === 'web' && !member ? joinLinks(locale).slice(1) : [])] };
  }
  const town = member ? await memberPlace(executor, member.userId) : null;
  const { yours, others } = await listBuys(executor, { viewerId: member?.userId ?? null, now, ...(town ? { placeCode: town.code } : {}) });
  const found = [...others, ...yours.filter(({ state }) => state === 'open')];
  const where = town ? t('together.say.in', { place: town.name }) : '';
  const open = { label: t('together.say.open'), href: TOGETHER_PAGE, strong: true as const };
  if (!found.length) return { ...NOTHING, lines: [t('together.say.none', { place: where }), t('together.say.start')], links: [open] };
  return {
    ...NOTHING, lines: [t('together.say.found', { place: where })],
    found: found.slice(0, SHOWN).map((one) => ({ title: one.title, detail: [t('together.each', { amount: formatLocalPrice(costOf(one.totalMinor, one.parts), one.currency, locale) }), one.place, t(one.parts - one.taken === 1 ? 'together.left_one' : 'together.left', { n: one.parts - one.taken, parts: one.parts })].join(' · '), url: `${TOGETHER_PAGE}#${one.id}` })),
    links: [open],
  };
}
