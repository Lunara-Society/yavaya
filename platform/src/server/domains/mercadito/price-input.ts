/**
 * "1500", "1,500.50", "1500,50" → minor units. Both separators occur across
 * the launch markets, so a lone comma followed by exactly two digits is read
 * as a decimal comma and any other comma as a thousands separator.
 */
export function parsePriceToMinor(raw: string): number | null {
  let value = raw.trim().replace(/\s/g, '');
  if (!value) return null;
  if (/^\d+,\d{2}$/.test(value)) value = value.replace(',', '.');
  else value = value.replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(minor) ? minor : null;
}
