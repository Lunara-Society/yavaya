// Draws the open pages of the notebook of credit that lies on a stall in "Tu puesto en Yavaya": the same people and amounts that the
// app's own notebook has in that film (films/puesto.clips.mjs).
//   node tools/studio/story/notebook.mjs <caveat-latin-600-normal.woff2> <out.jpg>
// The hand is Caveat (The Caveat Project Authors, SIL Open Font License 1.1).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const [font, out] = process.argv.slice(2);
const LEFT = [['Don Julio', 'who'], ['12 dic   pan dulce', '80'], ['18 dic   frijoles, queso', '140'], ['22 dic   arroz y aceite', '120'], ['', ''], ['debe', '340', 'sum']];
const RIGHT = [['La vecina Ana', 'who'], ['15 dic   huevos', '60'], ['19 dic   café, jabón', '120'], ['debe', '180', 'sum'], ['', ''], ['Marvin, el del taller', 'who'], ['17 dic   gaseosas, pan', '95'], ['', ''], ['Doña Tere', 'who paid'], ['15 dic   queso', '70', 'paid']];
/** No two lines are written equally straight. */
const crooked = (i) => `rotate(${(Math.sin(i * 12.9) * 0.9).toFixed(2)}deg) translate(${(Math.sin(i * 7.3) * 7).toFixed(1)}px, ${(Math.sin(i * 3.7) * 3).toFixed(1)}px)`;
const written = (lines, seed) => lines.map(([text, amount, kind], i) => {
  const who = amount?.startsWith('who');
  const style = [who ? 'who' : '', kind ?? '', amount?.includes('paid') || kind === 'paid' ? 'paid' : ''].join(' ');
  return `<p class="${style}" style="transform:${crooked(i + seed)}"><span>${text}</span><b>${who ? '' : amount ?? ''}</b></p>`;
}).join('');
const page = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: hand; src: url(data:font/woff2;base64,${readFileSync(font).toString('base64')}); font-weight: 600; }
* { margin: 0; box-sizing: border-box; }
body { width: 1680px; height: 1180px; display: flex; background: #EFE6CF; }
section { position: relative; width: 50%; padding: 96px 60px 0 118px; background:
  linear-gradient(90deg, transparent 92px, rgba(196,72,60,.55) 92px, rgba(196,72,60,.55) 95px, transparent 95px),
  repeating-linear-gradient(180deg, transparent 0 77px, rgba(70,110,170,.42) 77px 80px), radial-gradient(ellipse 90% 80% at 40% 40%, rgba(255,252,240,.7), rgba(203,180,132,.35)); }
section:first-child { box-shadow: inset -70px 0 80px -50px rgba(70,46,20,.55); } section:last-child { box-shadow: inset 70px 0 80px -50px rgba(70,46,20,.55); }
p { height: 80px; display: flex; justify-content: space-between; font: 600 62px/84px hand; color: #20346E; transform-origin: 0 100%; white-space: pre; }
.who { font-size: 78px; color: #16244F; } .sum b, .sum span { font-size: 76px; border-bottom: 5px solid #20346E; line-height: 74px; height: 78px; }
.paid { text-decoration: line-through 5px rgba(32,52,110,.85); opacity: .72; } b { font-weight: 600; }
</style><section>${written(LEFT, 1)}</section><section>${written(RIGHT, 20)}</section>`;
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1680, height: 1180 } });
await tab.setContent(page);
await tab.evaluate(() => document.fonts.ready);
await tab.screenshot({ path: out, type: 'jpeg', quality: 90 });
await browser.close();
