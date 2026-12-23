// Takes the real mountains and coasts out of the app (src/engine/reliefMap.ts) for the big camera: node relief.mjs <out-dir>
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { RELIEF } from '../../../src/engine/reliefMap.ts';

const out = process.argv[2];
mkdirSync(out, { recursive: true });
const { height, coast, columns, rows, world, left, top, step } = RELIEF;
writeFileSync(path.join(out, 'height.u16'), Buffer.from(height, 'base64'));
writeFileSync(path.join(out, 'coast.u8'), Buffer.from(coast, 'base64'));
writeFileSync(path.join(out, 'relief.json'), JSON.stringify({ columns, rows, world, left, top, step }));
console.log(columns, rows);
