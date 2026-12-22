// Where the product goes in "Roxi presenta tu producto": the middle of what she holds, 60 times a second, on a
// 1080 by 1920 picture. It comes from the marks of the original film (src/market/palm.json), cut and joined
// exactly as tools/film/present.sh cuts the film. Run from app-next: node tools/film/track.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const palm = JSON.parse(readFileSync('src/market/palm.json', 'utf8'));
const RATE = 60;
const LENGTH = Math.round(8.9 * RATE);
const JOIN = 10;
const PIECES = [{ from: 120, at: 0 }, { from: 1520, at: 1.85 * RATE }, { from: 1780, at: 5.8667 * RATE }];
const CROP = { x: 128, y: 60, scale: 1080 / 592 };
/** The marks were made on the film at one and a half times its size. */
const point = (frame) => { const [x, y] = palm[Math.min(frame, palm.length - 1)]; return [(x / 1.5 - CROP.x) * CROP.scale, (y / 1.5 - CROP.y) * CROP.scale]; };
const mix = (a, b, t) => a + (b - a) * t;
const at = (i) => {
  const index = PIECES.findLastIndex((piece) => i >= piece.at);
  const now = point(Math.round(PIECES[index].from + i - PIECES[index].at));
  const before = PIECES[index - 1];
  const t = before ? Math.min(1, (i - PIECES[index].at) / JOIN) : 1;
  if (t >= 1) return now;
  const past = point(Math.round(before.from + i - before.at));
  return [mix(past[0], now[0], t), mix(past[1], now[1], t)];
};
const track = Array.from({ length: LENGTH + 1 }, (_, i) => at(i).map((value) => Math.round(value * 10) / 10));
writeFileSync('modules/presenter/android/src/main/assets/presenter/track.json', JSON.stringify({ rate: RATE, lands: 58, at: point(178).map((value) => Math.round(value * 10) / 10), track }));
console.log(track.length, track[58], track[200], track[534]);
