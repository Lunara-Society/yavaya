// Draws what is written on the things of the told films: the open notebook of credit, the face of a meter, the bill of the electricity,
// and a message that one did not expect. Everything on them is an example: no company, no real person.
//   node tools/studio/story/drawn.mjs <notebook|meter|bill|message> <folder with the fonts> <out.jpg>
// The folder holds caveat.woff2 (the hand is Caveat, The Caveat Project Authors, SIL Open Font License 1.1) and jakarta-700.ttf,
// jakarta-500.ttf (Plus Jakarta Sans, the same licence).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const [name, fonts, out] = process.argv.slice(2);
const face = (family, file, weight, kind) => `@font-face { font-family: ${family}; font-weight: ${weight}; src: url(data:font/${kind};base64,${readFileSync(path.join(fonts, file)).toString('base64')}); }`;
const hand = () => face('hand', 'caveat.woff2', 600, 'woff2');
const print = () => face('print', 'jakarta-700.ttf', 700, 'ttf') + face('print', 'jakarta-500.ttf', 500, 'ttf');
/** No two lines are written equally straight. */
const crooked = (i) => `rotate(${(Math.sin(i * 12.9) * 0.9).toFixed(2)}deg) translate(${(Math.sin(i * 7.3) * 7).toFixed(1)}px, ${(Math.sin(i * 3.7) * 3).toFixed(1)}px)`;

// The same people and amounts that the app's own notebook has in "Tu puesto en Yavaya" (films/puesto.clips.mjs).
const LEFT = [['Don Julio', 'who'], ['12 dic   pan dulce', '80'], ['18 dic   frijoles, queso', '140'], ['22 dic   arroz y aceite', '120'], ['', ''], ['debe', '340', 'sum']];
const RIGHT = [['La vecina Ana', 'who'], ['15 dic   huevos', '60'], ['19 dic   café, jabón', '120'], ['debe', '180', 'sum'], ['', ''], ['Marvin, el del taller', 'who'], ['17 dic   gaseosas, pan', '95'], ['', ''], ['Doña Tere', 'who paid'], ['15 dic   queso', '70', 'paid']];
const written = (lines, seed) => lines.map(([text, amount, kind], i) => {
  const who = amount?.startsWith('who');
  const style = [who ? 'who' : '', kind ?? '', amount?.includes('paid') || kind === 'paid' ? 'paid' : ''].join(' ');
  return `<p class="${style}" style="transform:${crooked(i + seed)}"><span>${text}</span><b>${who ? '' : amount ?? ''}</b></p>`;
}).join('');

const DRAWN = {
  notebook: { size: [1680, 1180], page: () => `<style>${hand()}
body { display: flex; background: #EFE6CF; }
section { position: relative; width: 50%; padding: 96px 60px 0 118px; background:
  linear-gradient(90deg, transparent 92px, rgba(196,72,60,.55) 92px, rgba(196,72,60,.55) 95px, transparent 95px),
  repeating-linear-gradient(180deg, transparent 0 77px, rgba(70,110,170,.42) 77px 80px), radial-gradient(ellipse 90% 80% at 40% 40%, rgba(255,252,240,.7), rgba(203,180,132,.35)); }
section:first-child { box-shadow: inset -70px 0 80px -50px rgba(70,46,20,.55); } section:last-child { box-shadow: inset 70px 0 80px -50px rgba(70,46,20,.55); }
p { height: 80px; display: flex; justify-content: space-between; font: 600 62px/84px hand; color: #20346E; transform-origin: 0 100%; white-space: pre; }
.who { font-size: 78px; color: #16244F; } .sum b, .sum span { font-size: 76px; border-bottom: 5px solid #20346E; line-height: 74px; height: 78px; }
.paid { text-decoration: line-through 5px rgba(32,52,110,.85); opacity: .72; } b { font-weight: 600; }
</style><section>${written(LEFT, 1)}</section><section>${written(RIGHT, 20)}</section>` },
  // Seen through its glass: how many kilowatt-hours have gone through it, and above the wheel, how it is called.
  meter: { size: [900, 730], page: () => `<style>${print()}
body { background: radial-gradient(circle at 50% 40%, #F4F1E8, #D9D4C6); color: #1B1C1E; font: 500 30px print; text-align: center; padding-top: 70px; }
h1 { font: 700 58px print; letter-spacing: 6px; } div { display: inline-flex; gap: 10px; margin: 30px 0 22px; padding: 16px; background: #101113; border-radius: 10px; box-shadow: inset 0 6px 18px #000; }
b { width: 78px; height: 112px; font: 700 82px/112px print; color: #F3F0E6; background: linear-gradient(180deg, #17181B, #34363B 48%, #1A1B1E 52%, #26282C); border-radius: 5px; } b:last-child { color: #fff; background: linear-gradient(180deg, #5E1210, #A3221C 48%, #6E1512 52%, #8A1B17); }
</style><h1>kWh</h1><div>${'04182'.split('').map((digit) => `<b>${digit}</b>`).join('')}</div><p>120 V · 60 Hz · 1 fase</p>` },
  bill: { size: [1100, 1424], page: () => `<style>${print()}
body { background: #F6F2E7; color: #23262B; font: 500 38px print; padding: 90px 84px; }
h1 { font: 700 66px print; } h2 { font: 500 34px print; color: #6B6A63; margin-top: 8px; } hr { border: 0; border-top: 4px solid #23262B; margin: 44px 0 30px; }
p { display: flex; justify-content: space-between; padding: 21px 0; border-bottom: 2px solid #D5CFBD; } .bars { display: flex; align-items: flex-end; gap: 22px; height: 300px; margin: 56px 0 10px; }
.bars i { flex: 1; background: #B9B29C; border-radius: 6px 6px 0 0; } .bars i:last-child { background: #B3261E; } .total { font: 700 62px print; border: 0; padding-top: 44px; } small { font-size: 28px; color: #6B6A63; }
</style><h1>Recibo de la luz</h1><h2>Ejemplo · diciembre</h2><hr><p><span>Lectura anterior</span><b>3968</b></p><p><span>Lectura actual</span><b>4182</b></p><p><span>Consumo</span><b>214 kWh</b></p>
<div class="bars">${[46, 50, 48, 57, 62, 100].map((high) => `<i style="height:${high}%"></i>`).join('')}</div><small>Los últimos seis meses</small><p class="total"><span>A pagar</span><span>C$ 1,486</span></p>` },
  // What nobody has won: a message like those that the app teaches to recognise (src/trick).
  message: { size: [824, 1784], page: () => `<style>${print()}
body { background: radial-gradient(ellipse 120% 70% at 50% 20%, #1C2A3E, #070A10 70%); color: #fff; font: 500 34px/1.4 print; text-align: center; padding-top: 210px; }
h1 { font: 500 190px/1 print; letter-spacing: -6px; } h2 { font: 500 40px print; opacity: .8; margin-top: 14px; }
article { margin: 150px 40px 0; padding: 40px 44px; text-align: left; background: rgba(236,240,246,.94); color: #15181D; border-radius: 44px; } b { font: 700 36px print; display: flex; justify-content: space-between; margin-bottom: 14px; } b span { font: 500 28px print; opacity: .6; }
</style><h1>10:47</h1><h2>miércoles, 23 de diciembre</h2><article><b>Número desconocido<span>ahora</span></b>¡Felicidades! Su número fue seleccionado como ganador. Mande hoy el código que le llegó para recibir su premio.</article>` },
};
const { size: [width, height], page } = DRAWN[name];
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width, height } });
await tab.setContent(`<!doctype html><meta charset="utf-8"><style>* { margin: 0; box-sizing: border-box; } body { width: ${width}px; height: ${height}px; overflow: hidden; }</style>${page()}`);
await tab.evaluate(() => document.fonts.ready);
await tab.waitForTimeout(150);
await tab.screenshot({ path: out, type: 'jpeg', quality: 90 });
await browser.close();
