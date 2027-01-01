/**
 * The picture of a shared link (platform/public/ciudad/compartir.jpg), 1200 × 630: the city as derive.py cuts it for this, with
 * Yavaya's own letters over the lake. `node share.cjs <share-base.png>`, with Playwright at hand.
 */
const { readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const site = path.resolve(__dirname, '../../platform/public');
const data = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`;
const page = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Y;src:url(${data(path.join(site, 'fonts/yavaya.woff2'), 'font/woff2')});font-weight:100 900}
@font-face{font-family:J;src:url(${data(path.join(site, 'fonts/jakarta.woff2'), 'font/woff2')});font-weight:200 800}
*{margin:0}body{width:1200px;height:630px;background:#020606;position:relative;overflow:hidden}
img.c{position:absolute;inset:0;width:1200px;height:630px}
.v{position:absolute;inset:0;background:linear-gradient(100deg,rgba(2,6,6,.78) 0,rgba(2,6,6,.56) 30%,rgba(2,6,6,0) 56%)}
.t{position:absolute;left:58px;top:50px;color:#fff}
.b{display:flex;align-items:center;gap:22px}
.b img{width:104px;height:104px}
.y{font:700 104px/1 Y;letter-spacing:.05em;color:#ffc653}
p{font:700 42px/1.2 J;letter-spacing:-.02em;color:#f3faf8;margin-top:22px;text-shadow:0 0 18px #020606}
</style><img class="c" src="${data(path.resolve(process.argv[2]), 'image/png')}"><div class="v"></div>
<div class="t"><div class="b"><img src="${data(path.join(site, 'logo-icon-512.png'), 'image/png')}" style="border-radius:50%"><span class="y">YAVAYA</span></div><p>La plaza de Centroamérica</p></div>`;
(async () => {
  const browser = await chromium.launch();
  const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await tab.setContent(page);
  await tab.evaluate(() => document.fonts.ready);
  writeFileSync(path.join(site, 'ciudad/compartir.jpg'), await tab.screenshot({ type: 'jpeg', quality: 86 }));
  await browser.close();
})();
