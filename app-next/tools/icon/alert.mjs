// Draws tools/icon/alert.svg into assets/notification-icon.png: white on nothing, 96 by 96, as Android asks. Run: node tools/icon/alert.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const SIDE = 96;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: SIDE, height: SIDE } });
await page.setContent(`<style>*{margin:0}svg{position:fixed;inset:6px;width:${SIDE - 12}px;height:${SIDE - 12}px}</style>${readFileSync(new URL('alert.svg', import.meta.url), 'utf8')}`);
await page.screenshot({ path: new URL('../../assets/notification-icon.png', import.meta.url).pathname, omitBackground: true });
await browser.close();
