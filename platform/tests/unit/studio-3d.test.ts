import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LENGTHS, SET_KEYS, SET_OF, SHAPES, STUDIO_3D, TINT_KEYS } from '@/config/studio-3d';
import { isClosed } from '@/config/app-store';
import { studioWords } from '@/i18n/studio-3d';
import { lines, solidLine, writable, type Faces } from '@/ui/estudio3d/letters';
import { between, drop, ease, far, span, stand } from '@/ui/estudio3d/motion';

const publicFile = (name: string) => path.join(process.cwd(), 'public/estudio', name);
const faces = JSON.parse(readFileSync(publicFile('letters.json'), 'utf8')) as Faces;

describe('the studio of our own (docs/STUDIO-3D.md)', () => {
  it('has words and a picture for each set, colour and shape, in both languages', () => {
    for (const locale of ['es', 'en'] as const) {
      const words = studioWords(locale);
      expect(Object.keys(words.sets).sort()).toEqual([...SET_KEYS].sort());
      expect(Object.keys(words.tints).sort()).toEqual([...TINT_KEYS].sort());
      expect(Object.keys(words.shapes).sort()).toEqual(Object.keys(SHAPES).sort());
      expect(Object.values(words.ui).every(Boolean)).toBe(true);
    }
    SET_KEYS.forEach((key) => expect(existsSync(publicFile(`${key}.webp`)), key).toBe(true));
    ['muestra.mp4', 'muestra.webp'].forEach((name) => expect(existsSync(publicFile(name)), name).toBe(true));
    expect(SET_KEYS.every((key) => SET_OF[key].says.includes('name'))).toBe(true);
  });

  it('says everywhere the price that the card is charged', () => {
    // A price as we write it. Match: US$5, US$4.99. Never match: US$ 5, C$350.
    // Tester: https://regex101.com/?flavor=javascript&regex=US%5C%24%5Cd%2B(%3F%3A%5C.%5Cd%7B2%7D)%3F&flags=g&testString=US%245%0AUS%244.99%0AUS%24%205%0AC%24350
    const priced = /US\$\d+(?:\.\d{2})?/g;
    const price = `US$${STUDIO_3D.priceMinor / 100}`;
    for (const file of ['studio-3d/es', 'studio-3d/en']) {
      const said = readFileSync(path.join(process.cwd(), `src/i18n/${file}.ts`), 'utf8').match(priced) ?? [];
      expect(said.length, file).toBeGreaterThanOrEqual(3);
      expect([...new Set(said)], file).toEqual([price]);
    }
    // In files that speak of more things, only the sentences about the studio.
    const terms = { 'site/es': `**${price} al mes**`, 'site/en': `**${price} a month**` };
    Object.entries(terms).forEach(([file, words]) => expect(readFileSync(path.join(process.cwd(), `src/i18n/${file}.ts`), 'utf8'), file).toContain(words));
    const status = readFileSync(path.join(process.cwd(), 'src/i18n/dictionaries/film-ads.ts'), 'utf8').split('\n').filter((line) => line.includes("'capability.studio_3d.detail'"));
    expect(status.map((line) => line.match(priced))).toEqual([[price], [price]]);
  });

  it('is a shop, so the app that Google Play gives out never sells it', () => {
    expect(isClosed('/estudio/3d')).toBe(true);
  });

  it('writes what people here write, and leaves out what it cannot', () => {
    expect(writable(faces, 'serif', 'PIÑATERÍA DOÑA ÁNGELA')).toBe('PIÑATERÍA DOÑA ÁNGELA');
    expect(writable(faces, 'serif', 'TACOS 🌮 EL GÜERO')).toBe('TACOS EL GÜERO');
    expect(writable(faces, 'serif', '日本')).toBe('');
    expect(lines('CAFÉ OMETEPE', 4, 7)).toEqual(['CAFÉ', 'OMETEPE']);
    expect(lines('FERRETERÍA', 4, 7)).toEqual(['FERRETERÍA']);
    expect(lines('LA CASA DEL PAN DULCE', 3, 7).length).toBeLessThanOrEqual(3);
  });

  it('cuts letters that are solid, with their holes', () => {
    const { letters, wide } = solidLine(faces, 'serif', 'ÑO', 1, 0.4, 0.03);
    expect(letters).toHaveLength(2);
    letters.forEach(({ geometry }) => geometry.computeBoundingBox());
    const [n, o] = letters.map(({ geometry }) => geometry.boundingBox!);
    // A capital measures what was asked, and the tilde stands over it.
    expect(o!.max.y).toBeCloseTo(1, 1);
    expect(n!.max.y).toBeGreaterThan(1.1);
    expect(o!.max.z - o!.min.z).toBeCloseTo(0.4, 2);
    expect(wide).toBeGreaterThan(1.2);
    // An O with its hole has a face much smaller than its box.
    const at = letters[1]!.geometry.attributes.position!;
    const front = Array.from({ length: at.count / 3 }, (_, i) => [0, 1, 2].map((k) => [at.getX(i * 3 + k), at.getY(i * 3 + k), at.getZ(i * 3 + k)] as const)).filter((face) => face.every(([, , z]) => z > 0.399));
    const area = front.reduce((sum, [a, b, c]) => sum + Math.abs((b![0] - a![0]) * (c![1] - a![1]) - (c![0] - a![0]) * (b![1] - a![1])) / 2, 0);
    expect(area).toBeGreaterThan(0.15);
    expect(area).toBeLessThan((o!.max.x - o!.min.x) * (o!.max.y - o!.min.y) * 0.62);
  });

  it('moves without jumps, and what falls ends on the table', () => {
    expect([span(1, 2, 4), span(3, 2, 4), span(9, 2, 4)]).toEqual([0, 0.5, 1]);
    Object.values(ease).forEach((how) => expect([how(0), how(1)]).toEqual([0, 1]));
    expect([drop(0), drop(1)]).toEqual([1, 0]);
    const heights = Array.from({ length: 200 }, (_, i) => drop(i / 199));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(-1e-9);
    expect(Math.max(...heights.slice(1).map((value, i) => Math.abs(value - heights[i]!)))).toBeLessThan(0.03);
    const [a, b] = [stand([0, 1, 0], -30, 5, 2, 30), stand([0, 1, 0], 10, 5, 4, 30)];
    const half = between(a, b, 0.5).from;
    // Around what it looks at, not through it.
    expect(Math.hypot(half[0], half[1] - 1, half[2])).toBeCloseTo(Math.sqrt(8), 5);
    expect(far(2, 1, 30, 9 / 16)).toBeGreaterThan(far(2, 1, 30, 16 / 9));
    expect(LENGTHS.every((n) => Number.isInteger(n * 30))).toBe(true);
  });
});
