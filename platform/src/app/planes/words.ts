import { addDays } from '@/config/business-calendar';
import { BUSINESS_PLANS as P, MERCADITO_RULES } from '@/config/business-rules';
import type { Translator } from '@/i18n';
import type { Locale } from '@/i18n/config';
import { whatsappLink } from '@/server/domains/mercadito/rules';
import { formatLocalPrice } from '@/ui/mercadito/format';
import type { Leaf } from '@/ui/plans/almanac';
import type { AgreeWords, FormWords } from '@/ui/plans/form';
import { sayDate } from '@/ui/plans/say';

/** The words and the numbers of "Planes para negocios" (docs/PLANS-BUSINESS.md). */
export const ADS = MERCADITO_RULES.freeOpenListings;
export const money = (minor: number, locale: Locale): string => formatLocalPrice(minor, P.currency, locale);
/** What every sentence about the card needs. The price is the founder's: the card is for that place. */
export const cardValues = (locale: Locale) => ({ zero: money(0, locale), days: P.founder.freeDays, price: money(P.founder.priceMinor, locale), before: P.warnDaysBefore, grace: P.graceDays });
export const agreeWords = (t: Translator, locale: Locale): AgreeWords => ({ text: t('plans.agree', cardValues(locale)), show: t('plans.agree_show'), read: t('plans.calm.read'), href: '/planes/condiciones', go: t('plans.card.go'), where: t('plans.card.where') });
/** The team's own WhatsApp, as the foot of the site gives it. */
export const teamPhone = (href: string): string => href.slice(href.lastIndexOf('/') + 1);
export const sayPhone = (href: string): string => { const own = teamPhone(href).slice(P.phonePrefix.length); return `${own.slice(0, 4)} ${own.slice(4)}`; };
export const askTeam = (href: string, text: string): string => whatsappLink(teamPhone(href), text);

/** The days on which something happens, as if their page were published today. */
export function leavesFrom(today: string, t: Translator, locale: Locale): Leaf[] {
  const half = P.gives.normal.image / 2;
  const days = [[1, t('plans.almanac.published')], [P.almanac.firstImages, t('plans.almanac.first', { n: half })], [P.almanac.video, t('plans.almanac.video')], [P.almanac.otherImages, t('plans.almanac.other', { n: half })], [P.founder.freeDays + 1 - P.warnDaysBefore, t('plans.almanac.ask')], [P.founder.freeDays, t('plans.almanac.end')]] as const;
  return days.map(([n, text]) => {
    const day = addDays(today, n - 1);
    return { n, text, said: t('plans.almanac.day', { n }), number: String(Number(day.slice(8))), month: sayDate(day, locale, { month: 'long' }), weekday: sayDate(day, locale, { weekday: 'long' }), sunday: new Date(`${day}T12:00:00Z`).getUTCDay() === 0, date: sayDate(day, locale, { weekday: 'long', day: 'numeric', month: 'long' }) };
  });
}
export const formWords = (t: Translator, note: string): FormWords => ({ ...Object.fromEntries((['name', 'name_hint', 'what', 'what_hint', 'town', 'town_hint', 'person', 'phone', 'send', 'sending'] as const).map((key) => [key, t(`plans.form.${key}`)])), note }) as FormWords;
export const MOST = { name: P.nameMaxLength, what: P.whatMaxLength, town: P.townMaxLength };
