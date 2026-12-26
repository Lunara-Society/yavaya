import type { Locale } from '@/i18n/config';
import { intlLocale } from '@/ui/mercadito/format';

/** "28 de diciembre", from "2026-12-28". */
export const sayDate = (day: string, locale: Locale, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }): string => new Intl.DateTimeFormat(intlLocale(locale), { timeZone: 'UTC', ...options }).format(new Date(`${day}T12:00:00Z`));
export const sayFull = (day: string, locale: Locale): string => sayDate(day, locale, { day: 'numeric', month: 'long', year: 'numeric' });
