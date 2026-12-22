import { qrSvg } from '../hub/qrCode.ts';

/** A seller's stall as the server tells it, and the poster made from it. */
export type StallItem = { id: string; title: string; price: string; image: string | null; reserved: boolean; town: string };
export type StallData = {
  own: boolean; name: string; yayId: string; since: string; phoneVerified: boolean; url: string; card: string;
  deals: { done: number; good: number }; founder: Array<{ town: string; number: number }>; items: StallItem[];
};

/** The characters HTML reads as its own. Matches "<" in "a<b"; never matches letters. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%26%3C%3E%22%5D */
const SPECIAL = /[&<>"]/g;
const NAMES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const plain = (text: string) => text.replace(SPECIAL, (character) => NAMES[character]!);

/** One letter-size page to tape on the stall: the name, the code as large as it fits, and what to do with it. */
export const posterHtml = (stall: Pick<StallData, 'name' | 'url'>, words: { top: string; foot: string }): string => `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
@page { size: letter; margin: 0 }
* { box-sizing: border-box; margin: 0 }
body { font-family: Georgia, 'Times New Roman', serif; color: #15110a; background: #fff; height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 18mm 16mm; text-align: center }
.top { font-size: 24pt; letter-spacing: .3pt; color: #7a5d25 }
h1 { font-weight: 400; font-size: 48pt; line-height: 1.08; margin-top: 3mm; overflow-wrap: anywhere }
.foot { font: 17pt/1.4 Arial, sans-serif }
.mark { font-size: 21pt; letter-spacing: 5pt; margin-top: 7mm }
.link { font: 12pt Arial, sans-serif; color: #555; margin-top: 2mm }
</style></head><body><div><p class="top">${plain(words.top)}</p><h1>${plain(stall.name)}</h1></div>${qrSvg(stall.url, '128mm')}<div><p class="foot">${plain(words.foot)}</p><p class="mark">YAVAYA</p><p class="link">${plain(stall.url.replace('https://', ''))}</p></div></body></html>`;

/** The secret part of a deal's address. Matches "abc_123-x" in "https://yavaya.lat/trato/abc_123-x"; rejects "https://otra.com/abc". Tester: https://regex101.com/?flavor=javascript&regex=%5C%2Ftrato%5C%2F%28%5BA-Za-z0-9_-%5D%7B20%2C80%7D%29%24 */
const DEAL = /\/trato\/([A-Za-z0-9_-]{20,80})$/;
export const dealToken = (scanned: string): string | null => DEAL.exec(scanned)?.[1] ?? null;
