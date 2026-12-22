// Films one of our films: node tools/studio/shoot.mjs <film> <out-dir> [--draft] [--shots a,b] [--at 1.5,4.2]
//
//   --draft   half as large, one exposure: seconds instead of minutes, to see whether it works
//   --shots   films only these again, and takes the rest as they were filmed the last time
//   --at      only single pictures, at these seconds of the film, at full quality
//   --letters  only what is written over these pictures (their numbers), as pictures with nothing behind
//   --over <dir>  films nothing either: lays the titles and the sound over the pictures of the big camera in that folder
//   --score   films nothing: writes down where everything is at each picture (score.json), for the big camera (blender/film.py)
//
// The film is a file in films/ (what it is made of: film.ts). Its pictures are made in set.ts by the app's own scenes, sent
// here one by one, and put together with the sound that sound.py plays. Needs esbuild and Playwright's Chromium (ESBUILD says
// where esbuild is) and ffmpeg; nothing of this ships with the app.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import path from 'node:path';
import { parseArgs } from 'node:util';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const esbuild = require(process.env.ESBUILD ?? 'esbuild');
const here = import.meta.dirname;
const site = path.resolve(here, '../../../platform/public');
/** What the page asks for, and where it is. */
const FILES = { '.woff2': ['fonts', 'font/woff2'], '.webp': ['brand', 'image/webp'] };
const { values: { draft, shots: only, at, score, over, letters, exposures: asked, crew: hands }, positionals: [name, out] } = parseArgs({ allowPositionals: true, options: { draft: { type: 'boolean' }, shots: { type: 'string' }, at: { type: 'string' }, score: { type: 'boolean' }, over: { type: 'string' }, letters: { type: 'string' }, exposures: { type: 'string' }, crew: { type: 'string' } } });
const scale = draft ? 0.5 : 1;
const exposures = Number(asked ?? (draft ? 1 : 12));
/** How many work at the same time, and how many pictures each one takes at a go. */
const CREW = Number(hands ?? 4);
const PIECE = draft ? 90 : 30;
mkdirSync(path.join(out, 'takes'), { recursive: true });

const build = (contents, format) => esbuild.buildSync({ stdin: { contents, resolveDir: here, loader: 'ts' }, bundle: true, write: false, format, platform: format === 'esm' ? 'neutral' : 'browser', target: 'es2022', mainFields: ['module', 'main'] }).outputFiles[0].text;
const page = build(`import { film } from './films/${name}.ts'; import { openSet } from './set.ts';
window.film = film; window.start = async (setup) => { window.set = openSet(document.getElementById('c'), { film, ...setup }); await window.set.ready(); return window.set.size; };
window.take = async (shot, first, count, whole, to) => { window.set.begin(shot, first); for (let i = 0; i < count; i += 1) await fetch(to, { method: 'POST', body: window.set.next(whole + i) }); };`, 'iife');
const plan = path.join(out, 'plan.mjs');
writeFileSync(plan, build(`export { film } from './films/${name}.ts';`, 'esm'));
const { film } = await import(path.resolve(plan));
const [width, height] = film.size.map((side) => Math.round(side * scale));
const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Fraunces;src:url(/fraunces.woff2);font-weight:100 900}@font-face{font-family:Jakarta;src:url(/jakarta.woff2);font-weight:200 800}body{margin:0;background:#000}</style><canvas id="c"></canvas><script>
const born = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (...how) { const gl = born.apply(this, how); if (gl && how[0] === 'webgl2') Object.defineProperty(gl, 'canvas', { value: undefined }); return gl; };
</script><script>${page.replaceAll('</script', '<\\/script')}</script>`;

/** Who is waiting for pictures, by the number of the take. */
const takers = new Map();
const server = createServer(async (request, answer) => {
  if (request.method === 'POST') {
    const parts = [];
    for await (const part of request) parts.push(part);
    await takers.get(request.url)(Buffer.concat(parts));
    answer.end();
    return;
  }
  const [folder, kind] = FILES[path.extname(request.url)] ?? [];
  answer.setHeader('content-type', kind ?? 'text/html; charset=utf-8');
  answer.end(folder ? readFileSync(path.join(site, folder, path.basename(request.url))) : html);
}).listen(0, '127.0.0.1');
await once(server, 'listening');
const address = `http://127.0.0.1:${server.address().port}`;

const starts = film.shots.map((_, i) => film.shots.slice(0, i).reduce((all, { seconds }) => all + seconds, 0));
const frames = (seconds) => Math.round(seconds * film.fps);
const wanted = only?.split(',');
const pieces = film.shots.flatMap((shot, index) => Array.from({ length: Math.ceil(frames(shot.seconds) / PIECE) }, (_, i) => ({ shot, index, first: i * PIECE, count: Math.min(PIECE, frames(shot.seconds) - i * PIECE), file: path.join(out, 'takes', `${draft ? 'draft' : 'final'}-${shot.name}-${String(i).padStart(2, '0')}.mkv`) })));
const stills = at?.split(',').map((moment) => { const index = starts.findLastIndex((start) => start <= Number(moment) + 1e-6); return { shot: film.shots[index], index, first: frames(Number(moment) - starts[index]), count: 1, file: path.join(out, `at-${Number(moment).toFixed(2)}.png`) }; });
const todo = stills ?? pieces.filter(({ shot, file }) => !existsSync(file) || !wanted || wanted.includes(shot.name));

const raw = ['-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${width}x${height}`, '-r', String(film.fps), '-i', '-'];
const work = async (tab) => {
  for (let job = todo.shift(); job; job = todo.shift()) {
    const began = Date.now();
    const kept = stills ? ['-frames:v', '1', job.file] : ['-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-qp', '3', '-preset', 'ultrafast', '-pix_fmt', 'yuv444p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', job.file];
    const kitchen = spawn('ffmpeg', [...raw, ...kept], { stdio: ['pipe', 'inherit', 'inherit'] });
    const url = `/${job.index}-${job.first}`;
    takers.set(url, async (picture) => { if (!kitchen.stdin.write(picture)) await once(kitchen.stdin, 'drain'); });
    await tab.evaluate(([index, first, count, whole, to]) => window.take(index, first, count, whole, to), [job.index, job.first, job.count, frames(starts[job.index]) + job.first, url]);
    kitchen.stdin.end();
    await once(kitchen, 'close');
    console.log(`${job.shot.name} ${job.first}+${job.count}: ${((Date.now() - began) / 1000).toFixed(1)} s`);
  }
};
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const opened = async () => {
  const tab = await (await browser.newContext()).newPage();
  tab.setDefaultTimeout(0);
  tab.on('console', (message) => console.log('set:', message.text().slice(0, 600)));
  tab.on('pageerror', (error) => console.log('error:', String(error).slice(0, 900)));
  await tab.goto(address);
  await tab.evaluate((setup) => window.start(setup), { scale: score ? 0.05 : scale, exposures });
  return tab;
};
if (score) {
  const tab = await opened();
  const shots = [];
  for (const index of film.shots.keys()) shots.push(await tab.evaluate((which) => window.set.score(which), index));
  writeFileSync(path.join(out, 'score.json'), JSON.stringify({ name, size: film.size, fps: film.fps, drips: film.drips ?? [], sign: film.sign, shots }));
  await browser.close();
  server.close();
  process.exit(0);
}
const seconds = frames(film.shots.reduce((all, shot) => all + shot.seconds, 0)) / film.fps;
/** Plays the film's sound, and gives back where it is. */
const played = () => {
  const [sound, cues] = [path.join(out, 'sound.wav'), path.join(out, 'cues.json')];
  writeFileSync(cues, JSON.stringify({ seconds, cues: film.cues }));
  execFileSync('python3', [path.join(here, 'sound.py'), cues, sound], { stdio: 'inherit' });
  return sound;
};
/** How it is kept in the end: sharp in the dark, and playable everywhere. */
const KEPT = ['-c:v', 'libx264', '-profile:v', 'high', '-preset', draft ? 'veryfast' : 'slow', '-crf', draft ? '20' : '14', '-aq-mode', '3', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-g', String(film.fps * 2), '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest'];
if (letters) {
  const tab = await opened();
  for (const number of letters.split(',').map(Number)) {
    const file = path.join(out, `letters-${String(number).padStart(5, '0')}.png`);
    takers.set('/letters', async (picture) => { execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-i', '-', '-frames:v', '1', file], { input: picture }); });
    await tab.evaluate((which) => fetch('/letters', { method: 'POST', body: window.set.lettered(which) }), number);
  }
  await browser.close();
  server.close();
  process.exit(0);
}
if (over) {
  const tab = await opened();
  const made = path.join(out, `${name}.mp4`);
  const kitchen = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(film.fps), '-i', path.join(over, '%05d.png'), '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-r', String(film.fps), '-i', '-', '-i', played(),
    '-filter_complex', `[0]scale=${width}:${height}:flags=lanczos,format=gbrp[big];[big][1]overlay=format=gbrp:alpha=straight,noise=alls=2:allf=t,scale=out_color_matrix=bt709:out_range=tv[v]`, '-map', '[v]', '-map', '2:a', ...KEPT, made], { stdio: ['pipe', 'inherit', 'inherit'] });
  takers.set('/letters', async (picture) => { if (!kitchen.stdin.write(picture)) await once(kitchen.stdin, 'drain'); });
  await tab.evaluate(async (many) => { for (let i = 0; i < many; i += 1) await fetch('/letters', { method: 'POST', body: window.set.lettered(i) }); }, frames(seconds));
  kitchen.stdin.end();
  await once(kitchen, 'close');
  await browser.close();
  server.close();
  console.log(made);
  process.exit(0);
}
await Promise.all(Array.from({ length: Math.min(CREW, todo.length) }, async () => work(await opened())));
await browser.close();
server.close();

if (!stills) {
  const list = path.join(out, 'takes', 'list.txt');
  writeFileSync(list, pieces.map(({ file }) => `file '${path.resolve(file)}'`).join('\n'));
  const made = path.join(out, `${name}-draft.mp4`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', played(), '-map', '0:v', '-map', '1:a', ...KEPT, made], { stdio: 'inherit' });
  console.log(made);
}
