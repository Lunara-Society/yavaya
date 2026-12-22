import { qrSvg } from '../hub/qrCode.ts';
import { plain } from '../work/documents.ts';

/**
 * The sheet with the collar's tag, in three sizes: cut out, folded in half and covered with clear tape. Dark ink on white,
 * because it is printed at the corner shop; the code stays large enough for any camera even on a kitten's.
 */
export type Tag = { name: string; phone: string; link: string };
type Words = { tagFront: string; tagBack: string; tagHow: readonly string[]; tagSheet: (name: string) => string };

/** Each half, in millimetres. */
const SIZES = [{ wide: 52, tall: 34 }, { wide: 42, tall: 28 }, { wide: 33, tall: 22 }] as const;
/** The code's side, as part of the tag's height. */
const CODE = 0.74;
/** A bold serif capital takes about this part of its size. */
const LETTER = 0.78;
const POINTS = 2.83;

const PAW = '<svg viewBox="-64 -56 128 126" width="26%"><g fill="#15110a"><ellipse cy="34" rx="40" ry="32"/><ellipse cx="-44" cy="-4" rx="15" ry="21"/><ellipse cx="-16" cy="-30" rx="15" ry="21"/><ellipse cx="16" cy="-30" rx="15" ry="21"/><ellipse cx="44" cy="-4" rx="15" ry="21"/></g></svg>';
const STYLE = `@page{size:letter;margin:14mm}*{box-sizing:border-box;margin:0}body{font-family:Arial,Helvetica,sans-serif;color:#15110a}h1{font:400 20pt/1.2 Georgia,serif}ol{margin:4mm 0 8mm;padding-left:6mm;font-size:11pt;line-height:1.6}
.tag{display:flex;border:.5pt dashed #15110a;border-radius:4mm;margin-bottom:9mm}.half{display:flex;align-items:center;justify-content:center;text-align:center}.front{flex-direction:column;border-right:.4pt dotted #8a8070}.back{gap:3%;padding:0 3%}.back div{flex:1}
.name{font-family:Georgia,'Times New Roman',serif;font-weight:700;line-height:1.1}.small{line-height:1.2}.phone{font-weight:700;line-height:1.25;white-space:nowrap}`;

function tag({ name, phone, link }: Tag, { wide, tall }: { wide: number; tall: number }, words: Words): string {
  const said = name.trim().toUpperCase();
  const size = `width:${wide}mm;height:${tall}mm`;
  // In points: as large as the half allows, and never taller than a third of it.
  const letters = Math.min((tall / 3) * POINTS, (wide * 0.86 * POINTS) / Math.max(1, said.length * LETTER));
  const small = tall * 0.21;
  const free = wide - tall * CODE - wide * 0.09;
  const digits = Math.min(tall * 0.36, (free * POINTS) / Math.max(1, phone.trim().length * 0.58));
  return `<div class="tag" style="width:${wide * 2}mm"><div class="half front" style="${size}">${PAW}<p class="small" style="font-size:${small.toFixed(1)}pt">${words.tagFront}</p><p class="name" style="font-size:${letters.toFixed(1)}pt">${plain(said)}</p></div>
<div class="half back" style="${size}">${qrSvg(link, `${(tall * CODE).toFixed(1)}mm`)}<div><p class="small" style="font-size:${small.toFixed(1)}pt">${words.tagBack}</p><p class="phone" style="font-size:${digits.toFixed(1)}pt">${plain(phone.trim())}</p></div></div></div>`;
}

export function tagHtml(what: Tag, words: Words): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${STYLE}</style></head><body><h1>${plain(words.tagSheet(what.name.trim()))}</h1><ol>${words.tagHow.map((step) => `<li>${step}</li>`).join('')}</ol>${SIZES.map((size) => tag(what, size, words)).join('')}</body></html>`;
}
