/**
 * "1,800", "1.800", "1800.50", "1.800,50": thousands and decimals are written
 * both ways in Central America. A group of exactly three digits after the
 * last separator is thousands; anything else is decimals.
 */
export function parseAmount(text: string): number {
  // A minus sign is never stripped into a positive amount: "-5" is refused.
  if (/-\s*\d/.test(text)) return Number.NaN;
  const raw = text.replace(/[^\d.,]/g, '');
  if (!raw) return Number.NaN;
  const last = Math.max(raw.lastIndexOf('.'), raw.lastIndexOf(','));
  if (last === -1) return Number(raw);
  const decimals = raw.slice(last + 1);
  if (decimals.length === 3 && (raw.match(/[.,]/g) ?? []).length >= 1 && !/[.,]\d{1,2}$/.test(raw)) return Number(raw.replace(/[.,]/g, ''));
  return Number(`${raw.slice(0, last).replace(/[.,]/g, '')}.${decimals}`);
}
