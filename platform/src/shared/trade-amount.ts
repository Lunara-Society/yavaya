/** Parse the same grouped or decimal price on the form and at checkout. */
export function quoteMinor(raw: string) {
  const text = raw.trim();
  if (!/^(?:\d{1,10}|\d{1,3}(?:,\d{3})+)(?:[.]\d{1,2})?$|^\d{1,10},\d{2}$/.test(text)) return 0;
  const [units, cents = ''] = (/^\d+,\d{2}$/.test(text) ? text.replace(',', '.') : text.replaceAll(',', '')).split('.');
  const minor = Number(units) * 100 + Number(cents.padEnd(2, '0'));
  return minor <= 99_999_999_999 ? minor : 0;
}
