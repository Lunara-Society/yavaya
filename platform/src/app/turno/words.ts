import type { Translator } from '@/i18n';
import { TURN_RULES } from '@/config/business-rules';
import { intlLocale } from '@/ui/mercadito/format';
import type { Locale } from '@/i18n/config';
import type { PickDay, PickService, PickWords } from '@/ui/turns/picker';
import type { FreeDay, ServiceView } from '@/server/domains/turns/base';
import { instantOf } from '@/server/domains/turns/base';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { sayLength, type Lengths } from '@/ui/turns/say';

/** The words and the numbers of a shop, ready for the telephone (docs/TURNS.md). */
const PICK = ['what', 'day', 'hour', 'shut', 'full', 'morning', 'afternoon', 'night', 'none', 'none_any', 'soonest', 'turn', 'dial', 'who', 'phone', 'phone_note', 'ask', 'ask_hint', 'optional', 'chosen', 'send', 'move', 'sending'] as const satisfies ReadonlyArray<keyof PickWords>;
/** Without values, a phrase keeps its "{name}" in place: the telephone puts it there. */
export const pickWords = (t: Translator): PickWords => ({ ...Object.fromEntries(PICK.map((key) => [key, t(`turns.pick.${key}`)])), choose: t('turns.error.hour') }) as PickWords;
/** "C$", and not "NIO". */
export const signOf = (currency: string, locale: Locale): string => new Intl.NumberFormat(intlLocale(locale), { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find(({ type }) => type === 'currency')?.value ?? currency;
export const lengths = (t: Translator): Lengths => ({ minutes: t('turns.pick.minutes'), hours: t('turns.pick.hours'), hoursMinutes: t('turns.pick.hours_minutes') });

export function pickDays(days: readonly FreeDay[], { t, locale, timeZone, now }: { t: Translator; locale: Locale; timeZone: string; now: Date }): PickDay[] {
  const say = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString(intlLocale(locale), { timeZone: 'UTC', ...options });
  return days.map(({ day, open, free }, i) => ({
    day, open, free, shut: !open.some(([, to]) => to > now.getTime() + TURN_RULES.leadMinutes * 60_000), midnight: instantOf(day, 0, timeZone).getTime(),
    short: i === 0 ? t('turns.pick.today') : i === 1 ? t('turns.pick.tomorrow') : say(day, { weekday: 'short' }).replace('.', ''), date: say(day, { day: 'numeric', month: 'short' }).replace('.', ''), long: say(day, { weekday: 'long', day: 'numeric' }),
  }));
}
export const pickServices = (services: readonly ServiceView[], { t, locale, currency }: { t: Translator; locale: Locale; currency: string }): PickService[] =>
  services.map((one) => ({ id: one.id, name: one.name, minutes: one.minutes, lasts: sayLength(one.minutes, lengths(t)), price: one.priceMinor === null ? '' : formatLocalPrice(one.priceMinor, currency, locale) }));
