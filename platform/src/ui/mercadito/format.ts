/** Display formatting for Mercadito. Locale-aware, never hand-built strings. */

const INTL_LOCALE: Record<string, string> = { es: 'es-419', en: 'en-US' };

export function intlLocale(locale: string): string {
  return INTL_LOCALE[locale] ?? locale;
}

/**
 * The sign that people write at home, and never one that another of our countries writes too: a bare "$" would be pesos for some
 * and dollars for others. The browsers say "NIO 5,200" for Central America, which nobody here says (31 December 2026).
 */
const SIGNS: Record<string, string> = { NIO: 'C$', GTQ: 'Q ', HNL: 'L ', CRC: '₡', PAB: 'B/. ', BZD: 'BZ$', USD: 'US$', MXN: 'MX$' };

export function formatPrice(minor: number, currency: string, locale: string): string {
  const whole = minor % 100 === 0;
  const digits = { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 };
  const sign = SIGNS[currency];
  if (!sign) return new Intl.NumberFormat(intlLocale(locale), { style: 'currency', currency, ...digits }).format(minor / 100);
  // The space does not break: "Q" at the end of a line and "100" on the next is not a price.
  return sign.replace(' ', '\u00a0') + new Intl.NumberFormat(intlLocale(locale), digits).format(minor / 100);
}

/** The same amount with the sign people use at home ("C$ 300", "Q 100", "L 200"), for pages about one country, where it cannot be mistaken for another's. */
export function formatLocalPrice(minor: number, currency: string, locale: string): string {
  const whole = minor % 100 === 0;
  return new Intl.NumberFormat(intlLocale(locale), { style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(minor / 100);
}

/** The price as a seller types it back in, for the edit form. */
export function priceInputValue(minor: number): string {
  return minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
}

export function formatDate(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'medium' }).format(date);
}
