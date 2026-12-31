/**
 * From the pictures as they were made (PNG) to the ones the site serves: `node tools/calle/derive.mjs <folder with the PNG>`.
 *
 * One file for each place where it is seen, and no larger than a good telephone needs there: a house 640 pixels wide, what is
 * behind its door 320, and its wide wall twice, for a computer and, cut to the things that stand at its right, for a telephone.
 * AVIF first; WebP for the telephones that do not read it.
 */
import { mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..'); const sharp = createRequire(path.join(root, 'platform/package.json'))('sharp');
const from = path.resolve(process.argv[2] ?? 'out'); const to = path.join(root, 'platform/public/calle'); mkdirSync(path.join(to, 'cosas'), { recursive: true });
const HOUSES = ['mercadito', 'services', 'work', 'yavayago', 'community', 'sanctuary', 'animals', 'hogar', 'movilidad', 'salud', 'aprender', 'negocios', 'campo', 'barrio', 'diaspora'];
const QUALITY = { house: [50, 74], inside: [48, 70], wide: [50, 72], sky: [52, 74], thing: [54, 78], row: [46, 66] };

/** A little more colour than the camera gives, as the eye sees it at ten in the morning. */
const daylight = (image) => image.modulate({ saturation: 1.13, brightness: 1.03 }); const lamplight = (image) => image.modulate({ saturation: 1.06, brightness: 1.12 });
async function save(image, name, [avif, webp]) {
  const file = path.join(to, name); const raw = await image.png().toBuffer();
  await Promise.all([sharp(raw).avif({ quality: avif, effort: 7 }).toFile(`${file}.avif`), sharp(raw).webp({ quality: webp, effort: 6, alphaQuality: 90 }).toFile(`${file}.webp`)]);
}

for (const house of HOUSES) for (const [night, suffix, light] of [['', '', daylight], ['-night', '-n', lamplight]]) {
  const png = (state) => path.join(from, `${house}-${state}${night}.png`);
  if (existsSync(png('closed'))) await save(light(sharp(png('closed'))).resize({ width: 640, kernel: 'lanczos3' }), `${house}${suffix}`, QUALITY.house);
  if (existsSync(png('open'))) await save(light(sharp(png('open'))).removeAlpha().resize({ width: 320, kernel: 'lanczos3' }), `${house}-in${suffix}`, QUALITY.inside);
  if (existsSync(png('still'))) {
    const { width, height } = await sharp(png('still')).metadata();
    await save(light(sharp(png('still'))).removeAlpha().resize({ width: 1680, kernel: 'lanczos3' }), `${house}-w${suffix}`, QUALITY.wide);
    const wide = Math.round(height * 1.32); await save(light(sharp(png('still')).extract({ left: width - wide - Math.round(width * 0.012), top: 0, width: wide, height })).removeAlpha().resize({ width: 800, kernel: 'lanczos3' }), `${house}-m${suffix}`, QUALITY.wide);
  }
}
if (existsSync(path.join(from, 'sky-g.png'))) await save(sharp(path.join(from, 'sky-g.png')).resize({ width: 1800 }), 'cielo', QUALITY.sky);
if (existsSync(path.join(from, 'volcano-g.png'))) await save(sharp(path.join(from, 'volcano-g.png')).resize({ width: 1500 }), 'volcan', QUALITY.sky);
const things = path.join(from, 'things'); if (existsSync(things)) for (const file of readdirSync(things)) await save(daylight(sharp(path.join(things, file))).resize({ width: 300, kernel: 'lanczos3' }), `cosas/${path.basename(file, '.png')}`, QUALITY.thing);

/** The whole street, small, for the foot of every page: one picture, so that it costs one request. */
for (const [night, suffix, light] of [['', '', daylight], ['-night', '-n', lamplight]]) {
  const files = HOUSES.map((house) => path.join(from, `${house}-closed${night}.png`)); if (!files.every(existsSync)) continue; const [w, h] = [120, 200];
  const row = await Promise.all(files.map(async (file, i) => ({ input: await light(sharp(file)).resize(w, h, { kernel: 'lanczos3' }).png().toBuffer(), left: i * w, top: 0 })));
  await save(sharp({ create: { width: w * HOUSES.length, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(row), `fila${suffix}`, QUALITY.row);
}
const all = readdirSync(to, { recursive: true }).filter((f) => /\.(avif|webp)$/.test(f)); const kb = (end) => Math.round(all.filter((f) => f.endsWith(end)).reduce((sum, f) => sum + statSync(path.join(to, f)).size, 0) / 1024);
console.log(`${all.length} files; AVIF ${kb('.avif')} KB, WebP ${kb('.webp')} KB`);
