(async () => {
// Renders index.html frame by frame.
// Usage: node render.cjs <outdir> <full|overlay> <labels 0|1> [t1,t2,... for single test frames]
const { chromium } = require('playwright');
const { mkdirSync } = require('node:fs');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { extname, join } = require('node:path');
const [outdir, mode = 'full', labels = '0', only] = process.argv.slice(2);
const FPS = 30;
const types = { '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const root = __dirname;
const server = createServer(async (q, r) => {
  // The brand fonts live once, in the platform (platform/public/fonts); serve them from there.
  const name = decodeURIComponent(q.url.split('?')[0]);
  const p = extname(name) === '.woff2' ? join(__dirname, '../../../platform/public/fonts', name) : join(root, name);
  try { r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); r.end(await readFile(p)); }
  catch { r.writeHead(404); r.end(); }
}).listen(0);
const port = server.address().port;
mkdirSync(outdir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${port}/index.html?mode=${mode}&labels=${labels}`);
await page.waitForFunction(() => window.READY === true);
const total = await page.evaluate(() => window.TOTAL);
const times = only ? only.split(',').map(Number) : Array.from({ length: Math.round(total * FPS) }, (_, i) => i / FPS);
const png = mode === 'overlay';
for (let i = 0; i < times.length; i++) {
  await page.evaluate((t) => window.seek(t), times[i]);
  const name = only ? `t${times[i].toFixed(1)}` : String(i).padStart(5, '0');
  await page.screenshot({ path: join(outdir, `${name}.${png ? 'png' : 'jpg'}`), type: png ? 'png' : 'jpeg', quality: png ? undefined : 92, omitBackground: png });
}
await browser.close(); server.close();
console.log('frames', times.length);
})();
