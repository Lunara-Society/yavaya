/**
 * The papers the app makes: a quote, a CV, a harvest's accounts. One plain page of dark ink that
 * prints well on the oldest printer in town. Everything the member wrote is shown as text, never as HTML.
 */

/** The characters HTML reads as its own. Matches "&" in "Pérez & hijos"; never matches letters. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%26%3C%3E%22%5D */
const SPECIAL = /[&<>"]/g;
const NAMES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const plain = (text: string): string => text.replace(SPECIAL, (character) => NAMES[character]!).replaceAll('\n', '<br>');

const STYLE = `@page{size:letter;margin:17mm 18mm}*{box-sizing:border-box;margin:0}body{font:11.5pt/1.5 Arial,Helvetica,sans-serif;color:#16130c}
h1{font:400 27pt/1.15 Georgia,'Times New Roman',serif}h2{font:400 14pt/1.3 Georgia,serif;color:#7a5d25;margin:8mm 0 2mm}
.sub{font-size:12.5pt;color:#4c4434;margin-top:1mm}.rule{border-top:1.2pt solid #b9975a;margin:5mm 0}
table{width:100%;border-collapse:collapse;margin-top:3mm}td,th{padding:2.6mm 0;border-bottom:.5pt solid #cfc4ab;text-align:left;vertical-align:top}th{font-weight:600;color:#4c4434}.n{text-align:right;white-space:nowrap}
.total td{border-bottom:0;font:400 17pt/1.3 Georgia,serif;padding-top:4mm}.two{display:flex;justify-content:space-between;gap:12mm}.job{margin-bottom:4mm;break-inside:avoid}.job b{font-size:12.5pt}.soft{color:#5a5240}
.sign{margin-top:22mm;width:70mm;border-top:.7pt solid #16130c;padding-top:1.5mm;font-size:10pt}.foot{margin-top:10mm;font-size:9pt;color:#7d745f}ul{padding-left:5mm}`;
const page = (body: string): string => `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${STYLE}</style></head><body>${body}</body></html>`;
const FOOT = '<p class="foot">Hecho con Yavaya, yavaya.lat</p>';

export type Quote = { id: string; you: string; trade: string; phone: string; client: string; job: string; items: Array<{ what: string; amount: number }>; days: number; valid: number; half: boolean; notes: string; day: string };
export const totalOf = (quote: Pick<Quote, 'items'>): number => quote.items.reduce((sum, item) => sum + item.amount, 0);

export function quoteHtml(quote: Quote, money: (value: number) => string, words: { doc: string; for: string; date: string; total: string; signature: string; days: string; daysShow: (n: number) => string; valid: string; halfLine: (m: string) => string }): string {
  const rows = quote.items.map((item) => `<tr><td>${plain(item.what)}</td><td class="n">${plain(money(item.amount))}</td></tr>`).join('');
  return page(`<div class="two"><div><h1>${plain(quote.you)}</h1><p class="sub">${plain([quote.trade, quote.phone].filter(Boolean).join(' · '))}</p></div><div class="n"><p class="sub">${words.doc}</p><p class="soft">${words.date}: ${plain(quote.day)}</p></div></div><div class="rule"></div>
<p><span class="soft">${words.for}:</span> ${plain(quote.client)}</p><h2>${plain(quote.job)}</h2><table>${rows}<tr class="total"><td>${words.total}</td><td class="n">${plain(money(totalOf(quote)))}</td></tr></table>
${quote.half ? `<p>${plain(words.halfLine(money(totalOf(quote) / 2)))}</p>` : ''}<p class="soft">${words.days} ${words.daysShow(quote.days)}. ${words.valid} ${words.daysShow(quote.valid)}.</p>
${quote.notes ? `<h2>&nbsp;</h2><p>${plain(quote.notes)}</p>` : ''}<p class="sign">${words.signature}</p>${FOOT}`);
}

export type Job = { what: string; where: string; when: string; did: string };
export type CvSheet = { name: string; want: string; phone: string; town: string; about: string; jobs: Job[]; study: string; skills: string[]; other: string; reference: string };

export function cvHtml(cv: CvSheet, heads: Record<string, string>): string {
  const part = (key: string, body: string) => (body ? `<h2>${heads[key]}</h2>${body}` : '');
  const jobs = cv.jobs.map((job) => `<div class="job"><b>${plain(job.what)}</b><br><span class="soft">${plain([job.where, job.when].filter(Boolean).join(' · '))}</span>${job.did ? `<br>${plain(job.did)}` : ''}</div>`).join('');
  const skills = [...cv.skills, cv.other.trim()].filter(Boolean);
  return page(`<h1>${plain(cv.name)}</h1><p class="sub">${plain(cv.want)}</p><p class="soft">${plain([cv.phone, cv.town].filter(Boolean).join(' · '))}</p><div class="rule"></div>
${part('about', cv.about.trim() ? `<p>${plain(cv.about.trim())}</p>` : '')}${part('jobs', jobs)}${part('study', cv.study.trim() ? `<p>${plain(cv.study.trim())}</p>` : '')}${part('skills', skills.length ? `<ul>${skills.map((skill) => `<li>${plain(skill)}</li>`).join('')}</ul>` : '')}${part('reference', cv.reference.trim() ? `<p>${plain(cv.reference.trim())}</p>` : '')}`);
}

export function accountsHtml(title: string, sub: string, facts: ReadonlyArray<readonly [string, string]>, entries: ReadonlyArray<readonly [string, string, string]>): string {
  return page(`<h1>${plain(title)}</h1><p class="sub">${plain(sub)}</p><div class="rule"></div><table>${facts.map(([name, value]) => `<tr><td>${plain(name)}</td><td class="n">${plain(value)}</td></tr>`).join('')}</table>
<h2>Apuntes</h2><table>${entries.map(([day, what, amount]) => `<tr><td>${plain(day)}</td><td>${plain(what)}</td><td class="n">${plain(amount)}</td></tr>`).join('')}</table>${FOOT}`);
}
