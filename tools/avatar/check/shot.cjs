const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('process.argv[2] || 'http://localhost:8793/index.html'');
  await p.waitForFunction(() => window.RESULT, null, { timeout: 90000 });
  const r = await p.evaluate(() => window.RESULT);
  await p.screenshot({ path: 'avatar-grid.png' });
  console.log(JSON.stringify(r, null, 1)); console.log('ERRS', errs.slice(0, 5));
  await b.close();
})();
