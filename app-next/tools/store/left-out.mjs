// Makes the app's code as the build for Google Play does, and looks inside for what has to stay out of it: the medical tools
// (src/hub/medical.ts), down to their sentences. It fails when it finds one.
//   node tools/store/left-out.mjs [folder that was already exported]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { build } = JSON.parse(readFileSync(path.join(app, 'eas.json'), 'utf8'));
const out = process.argv[2] ?? mkdtempSync(path.join(tmpdir(), 'yavaya-store-'));
if (!process.argv[2]) {
  execFileSync('npx', ['--no-install', 'expo', 'export', '--platform', 'android', '--no-minify', '--no-bytecode', '--output-dir', out], { cwd: app, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production', EAS_BUILD_PROFILE: 'production', ...build.production.env } });
}
const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((file) => file.isFile());
const code = files.filter(({ name }) => name.endsWith('.js')).map(({ parentPath, name }) => readFileSync(path.join(parentPath, name), 'utf8')).join('\n');

const words = async (name) => Object.values(await import(path.join(app, 'src/words', name)));
const sentences = (value) => {
  if (typeof value === 'string') return [value];
  return value && typeof value === 'object' ? Object.values(value).flatMap(sentences) : [];
};
/** An accent may be written in several ways in the code, so only a stretch without any is looked for. Matches "Medila otra vez " in "Medila otra vez mañana". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%20-%26%28-%5B%5C%5D-%7E%5D%7B18%2C%7D */
const PLAIN = /[ -&(-[\]-~]{18,}/g;
/** The stretches of each sentence that has any. A sentence is there when all of its stretches are: one alone may be anybody's ("al centro de salud"). */
const stretches = (value) => [...new Set(sentences(value))].map((text) => text.match(PLAIN) ?? []).filter((parts) => parts.length > 0);
const found = (value) => stretches(value).filter((parts) => parts.every((part) => code.includes(part)));

const medical = [...(await words('aid.ts')), ...(await words('vitals.ts'))];
const others = await words('sunrise.ts');
const [left, there] = [found(medical), found(others)];
// What is in every version has to be seen: if not, this was looking in the wrong place.
if (there.length < stretches(others).length * 0.9) throw Error(`Looked in the wrong place: ${there.length} of ${stretches(others).length} sentences of "Buenos días" were found`);
if (left.length > 0) throw Error(`The app for Google Play still has ${left.length} sentences of the medical tools, such as "${left[0].join('…')}"`);
console.log(`None of ${stretches(medical).length} sentences of the medical tools is in the app for Google Play (${(code.length / 1e6).toFixed(1)} MB of code, ${files.length} files).`);
