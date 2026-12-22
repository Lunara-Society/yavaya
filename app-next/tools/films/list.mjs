// Lists the districts' films for the store's lighter app, which leaves them out and brings them later on Wi-Fi
// (src/films/library.ts), and copies them under the names they are published with. Each name carries the first
// letters of the film's own fingerprint, so a film that changes is a new file and nobody keeps an old one.
//
//   node tools/films/list.mjs [folder for the copies]
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const FINGERPRINT = 8;
const app = path.resolve(import.meta.dirname, '../..');
const from = path.join(app, 'assets/districts/films');
const [out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });

const list = readdirSync(from).filter((name) => name.endsWith('.mp4')).sort().map((name) => {
  const film = readFileSync(path.join(from, name));
  const key = path.basename(name, '.mp4');
  const file = `${key}-${createHash('sha256').update(film).digest('hex').slice(0, FINGERPRINT)}.mp4`;
  if (out) copyFileSync(path.join(from, name), path.join(out, file));
  return [key, { file, bytes: film.length }];
});
writeFileSync(path.join(app, 'src/films/films.json'), `${JSON.stringify(Object.fromEntries(list), null, 2)}\n`);
console.log(`${list.length} films, ${(list.reduce((sum, [, { bytes }]) => sum + bytes, 0) / 1e6).toFixed(1)} MB`);
