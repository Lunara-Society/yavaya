/** Pure, provider-free file generation. RTF is editable; CSV values are typed numbers or fixed labels. */
export type ReportRow = { currency: string; sales: number; salesCount: number; costedSales: number; costOfCostedSales: number; grossProfitOnCosted: number; stockBought: number; expenses: number; cashDifference: number; owedToMe: number; iOwe: number };
const csvText = (value: string) => '"' + (/^[=+@\-\t\r\n]/.test(value) ? "'" : '') + value.replace(/"/g, '""') + '"';
export function reportCsv(columns: string[], rows: ReportRow[]): string {
  return '\uFEFF' + [columns.map(csvText).join(','), ...rows.map(row => [csvText(row.currency), row.sales.toFixed(2), row.salesCount, row.costedSales.toFixed(2), row.costOfCostedSales.toFixed(2), row.grossProfitOnCosted.toFixed(2), row.stockBought.toFixed(2), row.expenses.toFixed(2), row.cashDifference.toFixed(2), row.owedToMe.toFixed(2), row.iOwe.toFixed(2)].join(','))].join('\r\n') + '\r\n';
}

/** Escapes control syntax, preserves line breaks, encodes Unicode as UTF-16 units. */
export function rtfEscape(value: string): string {
  let result = '';
  for (const unit of value.replace(/\r\n?/g, '\n').split('')) {
    const n = unit.charCodeAt(0);
    if (unit === '\n') result += '\\line ';
    else if (unit === '\t') result += '\\tab ';
    else if (unit === '\\' || unit === '{' || unit === '}') result += '\\' + unit;
    else if (n >= 32 && n <= 126) result += unit;
    else if (n >= 32) result += '\\u' + (n > 32767 ? n - 65536 : n) + '?';
  }
  return result;
}
export type DocumentFields = { kind: string; heading: string; author: string; recipient: string; date: string; body: string };
export function documentRtf(fields: DocumentFields, labels: { author: string; recipient: string; date: string; quoteNote: string }): string {
  const e = rtfEscape;
  return '{\\rtf1\\ansi\\uc1\\deff0{\\fonttbl{\\f0 Calibri;}}{\\colortbl;\\red24\\green30\\blue43;\\red151\\green113\\blue39;}\\paperw11907\\paperh16840\\margl1440\\margr1440\\margt1200\\margb1200' +
    '\\f0\\cf2\\fs22\\b ' + e(fields.kind) + '\\b0\\par\\cf1\\fs44\\b ' + e(fields.heading) + '\\b0\\par\\pard\\sa180\\fs22 ' +
    e(labels.author + ': ' + fields.author) + '\\par ' + e(labels.recipient + ': ' + fields.recipient) + '\\par ' + e(labels.date + ': ' + fields.date) +
    '\\par\\pard\\sa240\\sl276\\slmult1\\fs24 ' + e(fields.body) + '\\par\\pard\\cf2\\fs18 ' + e(labels.quoteNote) + '\\par}';
}
