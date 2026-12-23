// Draws the app's real screens (src/hub, src/salud…) in a browser and saves pictures of them, so we can
// see and use a screen without a phone or an emulator. React Native becomes react-native-web, the
// phone's own parts become the small stand-ins in ./stubs, and the server is whatever the plan says.
//
//   SCREENS=<folder with react-native-web, react, react-dom and esbuild> node tools/screen-check/check.mjs <plan.mjs> <out-dir>
//
// A plan exports `entry` (TSX for the root component, default export), `api` (path → answer) and
// `shots`: { name: async (page) => … }. None of this ships with the app.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { openPlan } from './open.mjs';

const [script, out] = process.argv.slice(2);
const plan = await import(pathToFileURL(path.resolve(script)).href);
mkdirSync(out, { recursive: true });
const { browser, tab } = await openPlan(plan);
for (const [name, step] of Object.entries(plan.shots)) {
  await step(tab);
  await tab.screenshot({ path: path.join(out, `${name}.png`) });
  console.log('shot', name);
}
await browser.close();
