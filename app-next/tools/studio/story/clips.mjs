// Films the app's real screens, picture by picture, for the told films:
//   SCREENS=<folder with react-native-web, react, react-dom and esbuild> node tools/studio/story/clips.mjs <list.mjs> <out-dir> [name,name…|all] [sheet]
//
// The list exports `clips`: { name: { plan, seconds, warm?, before?, acts? } }. `plan` is what screen-check/open.mjs opens. The
// screen's clock stands still between pictures, so what is filmed does not depend on how fast this machine is. `acts` is what
// somebody does on the screen: [[second, async (tab) => …], …]. `warm` is how long the screen has been open when the clip starts, and
// `before` what has been done on it by then: async (tab, go) => …, where go(ms) lets time pass. Each clip is saved as
// <out-dir>/<name>.mp4, 30 pictures a second, three points for each of the phone's. With `sheet` it is only looked at: half a second
// from one picture to the next, small, side by side in <out-dir>/<name>.png.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { once } from 'node:events';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { openPlan } from '../../screen-check/open.mjs';

const [list, out, only, sheet] = process.argv.slice(2);
const FPS = 30;
/** The day it is in the films: the one on which they are made, for the plans count their days from it; ten past nine in Managua. */
const NOW = new Date(`${new Date().toISOString().slice(0, 10)}T15:10:00Z`);
mkdirSync(out, { recursive: true });
// The plans count from now when they say that something was an hour ago: here now is that day too.
const clock = Date.now.bind(Date);
const shift = NOW.getTime() - clock();
Date.now = () => clock() + shift;
const { clips } = await import(pathToFileURL(path.resolve(list)).href);

/** Lets time go on. In small steps, so that what waits for something else that waits gets its turn. */
const go = async (tab, ms) => { await tab.clock.runFor(ms); };
/** A sheet takes one of so many pictures. */
const EVERY = 15;
for (const name of !only || only === 'all' ? Object.keys(clips) : only.split(',')) {
  const { plan, seconds, warm = 1500, before, acts = [], scale: fine = 3 } = clips[name];
  const scale = sheet ? 0.6 : fine;
  const began = Date.now();
  const { browser, tab } = await openPlan(plan, { scale, now: NOW, film: true });
  await tab.waitForTimeout(400);
  const pass = async (ms) => { for (let i = 0; i < ms / 50; i += 1) await go(tab, 50); };
  await pass(warm);
  await before?.(tab, async (ms) => { await tab.waitForTimeout(60); await pass(ms); });
  await tab.waitForTimeout(150);
  const { width, height } = plan.size ?? { width: 412, height: 892 };
  const many = Math.round(seconds * FPS);
  const kept = sheet ? ['-vf', `tile=${Math.min(12, Math.ceil(many / EVERY))}x${Math.ceil(many / EVERY / 12)}:padding=4`, '-frames:v', '1', path.join(out, `${name}.png`)] : ['-vf', `scale=${width * scale}:${height * scale}:out_color_matrix=bt709:out_range=tv,format=yuv444p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '9', '-profile:v', 'high444', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', path.join(out, `${name}.mp4`)];
  const kitchen = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', ...kept], { stdio: ['pipe', 'inherit', 'inherit'] });
  const todo = [...acts].sort(([a], [b]) => a - b);
  for (let i = 0; i < many; i += 1) {
    while (todo.length && todo[0][0] <= i / FPS + 1e-6) await todo.shift()[1](tab);
    await go(tab, i % 3 === 2 ? 34 : 33);
    if (sheet && i % EVERY) continue;
    const picture = await tab.screenshot({ type: 'jpeg', quality: 98 });
    if (!kitchen.stdin.write(picture)) await once(kitchen.stdin, 'drain');
  }
  kitchen.stdin.end();
  await once(kitchen, 'close');
  await browser.close();
  console.log(`${name}: ${many} pictures in ${((Date.now() - began) / 1000).toFixed(0)} s`);
}
