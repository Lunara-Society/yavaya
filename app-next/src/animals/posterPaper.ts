import { plain } from '../work/documents.ts';

/** The lost-pet poster: how its words break into lines on the picture, and the printed page with its strips to tear off. */
export type PosterSheet = { kind: 'lost' | 'found'; photo: string | null; name: string; looks: string; where: string; when: string; phone: string; reward: string };

/** Breaks a text into lines of at most `wide` letters, by words. What does not fit in `most` lines ends in "…". */
export function linesOf(text: string, wide: number, most: number): string[] {
  const whole = text.trim().replaceAll('\n', ' ').split(' ').filter(Boolean).reduce<string[]>((lines, word) => {
    const last = lines.at(-1);
    return last !== undefined && last.length + word.length + 1 <= wide ? [...lines.slice(0, -1), `${last} ${word}`] : [...lines, word];
  }, []);
  if (whole.length <= most) return whole;
  const kept = whole.slice(0, most);
  return kept.map((line, index) => (index === most - 1 ? `${line.slice(0, wide - 1)}…` : line));
}

const STRIPS = 9;
const STYLE = `@page{size:letter;margin:12mm 12mm 0}*{box-sizing:border-box;margin:0}body{font-family:Arial,Helvetica,sans-serif;color:#14110a;text-align:center}
.head{background:#14110a;color:#f7f2e6;font:700 62pt/1.25 Georgia,serif;letter-spacing:1pt;-webkit-print-color-adjust:exact}.photo{width:100%;height:112mm;object-fit:cover;display:block}
h1{font:400 42pt/1.15 Georgia,serif;margin-top:4mm}p{font-size:16pt;line-height:1.35;margin-top:2mm}.strong{font-weight:700}.reward{display:inline-block;margin-top:3mm;padding:1.5mm 6mm;background:#ddbb79;font-size:19pt;font-weight:700;-webkit-print-color-adjust:exact}
.phone{font-size:40pt;font-weight:700;line-height:1.2;margin-top:1mm}.strips{position:fixed;left:0;right:0;bottom:0;display:flex;border-top:.8pt dashed #7d745f}
.strips div{flex:1;height:44mm;border-right:.8pt dashed #7d745f;writing-mode:vertical-rl;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11pt;line-height:1.35}.strips div:last-child{border-right:0}.strips b{font-size:15pt}`;

/** One page, with the number to tear off at the bottom. `photo` is the picture itself, not a link: the page must print without signal. */
export function posterHtml(sheet: PosterSheet, words: { heads: Record<PosterSheet['kind'], string>; call: string; rewardShow: (text: string) => string }): string {
  const line = (text: string, kind = '') => (text.trim() ? `<p class="${kind}">${plain(text.trim())}</p>` : '');
  const strips = Array.from({ length: STRIPS }, () => `<div><span>${plain(sheet.name.trim() || words.heads[sheet.kind])}</span><b>${plain(sheet.phone)}</b></div>`).join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${STYLE}</style></head><body><div class="head">${words.heads[sheet.kind]}</div>${sheet.photo ? `<img class="photo" src="${sheet.photo}">` : ''}
${sheet.name.trim() ? `<h1>${plain(sheet.name.trim())}</h1>` : ''}${line(sheet.looks)}${line([sheet.where.trim(), sheet.when.trim()].filter(Boolean).join('. '), 'strong')}${sheet.reward.trim() ? `<div class="reward">${plain(words.rewardShow(sheet.reward.trim()))}</div>` : ''}
<p>${words.call}</p><div class="phone">${plain(sheet.phone)}</div><div class="strips">${strips}</div></body></html>`;
}
