// Draws one of the app's live 3D scenes in a browser and saves pictures of it, so we can see how it
// looks without a phone. The scene code is the app's own (src/engine), unchanged.
//
//   node tools/scene-check/check.mjs <script.mjs> <out-dir>
//
// The script exports `entry` (the module to bundle, relative to src/engine), `size` [w, h] and
// `shots`: { name: async (page) => … } where `page` runs code against window.scene. With `clear`, what
// is not drawn is left out of the picture, for pictures that are laid over something else.
// Needs esbuild and Playwright's Chromium; neither ships with the app.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const esbuild = require(process.env.ESBUILD ?? 'esbuild');
const root = path.resolve(import.meta.dirname, '../..');
const [script, out] = process.argv.slice(2);
const plan = await import(pathToFileURL(path.resolve(script)).href);
const [width, height] = plan.size;
mkdirSync(out, { recursive: true });

const bundle = await esbuild.build({
  stdin: { contents: plan.entry, resolveDir: path.join(root, 'src/engine'), loader: 'ts' },
  bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022',
  loader: { '.png': 'dataurl', '.webp': 'dataurl', '.jpg': 'dataurl' },
});
const page = path.join(tmpdir(), `scene-${process.pid}.html`);
writeFileSync(page, `<!doctype html><meta charset="utf-8"><body style="margin:0;background:${plan.clear ? 'transparent' : '#000'}"><canvas id="c" width="${width}" height="${height}"></canvas><script>
// Behind a phone's context there is no canvas: whoever asks for it has to fail here too.
const born = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (...how) { const gl = born.apply(this, how); if (gl && how[0] === 'webgl2') Object.defineProperty(gl, 'canvas', { value: undefined }); return gl; };
</script><script>${bundle.outputFiles[0].text}</script>`);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const tab = await browser.newPage({ viewport: { width, height } });
tab.on('console', (message) => console.log('page:', message.text().slice(0, 600)));
tab.on('pageerror', (error) => console.log('error:', String(error).slice(0, 900)));
await tab.goto(pathToFileURL(page).href);
const run = (fn, arg) => tab.evaluate(fn, arg);
for (const [name, step] of Object.entries(plan.shots)) {
  await step(run);
  await tab.screenshot({ path: path.join(out, `${name}.png`), omitBackground: Boolean(plan.clear) });
}
await browser.close();
