import { createRequire } from 'node:module';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

const { compare, light, sideBySide } = createRequire(import.meta.url)('../look/compare.cjs') as {
  compare(a: Buffer, b: Buffer): Promise<{ share: number; taller: number; cells: { x: number; y: number }[]; cell: number }>;
  light(picture: Buffer): Promise<Buffer>;
  sideBySide(a: Buffer, b: Buffer, seen: unknown): Promise<Buffer>;
};
const page = (inside: string, height = 800) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="${height}"><rect width="400" height="${height}" fill="#071c24"/>${inside}</svg>`)).png().toBuffer();
const button = (x: number, fill = '#d9b441') => `<rect x="${x}" y="200" width="160" height="48" rx="12" fill="${fill}"/>`;

describe('comparing a page with its approved picture (tests/look)', () => {
  it('sees a button that moved or changed colour, and where', async () => {
    const approved = await page(button(40));
    expect((await compare(approved, await page(button(40)))).share).toBe(0);
    const moved = await compare(approved, await page(button(120)));
    expect(moved.share).toBeGreaterThan(0.01);
    expect(moved.cells.every(({ y }) => y >= 184 && y <= 256)).toBe(true);
    expect((await compare(approved, await page(button(40, '#b3402e')))).share).toBeGreaterThan(0.01);
  });

  it('does not mind a line drawn a hair away, as another computer draws it', async () => {
    const line = (y: number) => `<rect x="40" y="${y}" width="300" height="1" fill="#f3e9d2"/>`;
    expect((await compare(await page(line(300)), await page(line(300.3)))).share).toBeLessThan(0.004);
  });

  it('finds a page full of small strong edges the same as its light copy, and still sees what moved on it', async () => {
    const roof = Array.from({ length: 80 }, (_, i) => `<rect x="${i * 5}" y="0" width="3" height="180" fill="${i % 2 ? '#c4471b' : '#5a1c0b'}"/>`).join('');
    const approved = await light(await page(roof + button(40, '#f7b32b')));
    expect((await compare(approved, await page(roof + button(40, '#f7b32b')))).share).toBe(0);
    expect((await compare(approved, await page(roof + button(120, '#f7b32b')))).share).toBeGreaterThan(0.01);
  });

  it('says how much taller a page is, and draws both', async () => {
    const [was, is] = [await page(button(40)), await page(button(40), 900)];
    const seen = await compare(was, is);
    expect(seen.taller).toBe(100);
    expect(await sharp(await sideBySide(was, is, seen)).metadata()).toMatchObject({ width: 400 * 3 + 32, height: 900 });
  });
});
