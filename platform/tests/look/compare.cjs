/**
 * How alike two pictures of a page are (docs: tests/look/README.md).
 *
 * Both are brought down to one point for each 8 of the screen. A letter that
 * is drawn a hair thinner on another computer disappears in that; a button
 * that moved, a colour that changed or a picture that did not come does not.
 */
const sharp = require('sharp');

const CELL = 8;
/** How far apart a point's red, green or blue must be, of 255, to count as different. */
const APART = 18;

const small = async (picture, width, height) => {
  const { data } = await sharp(picture).flatten({ background: '#000' }).extract({ left: 0, top: 0, width, height })
    .resize(Math.max(1, Math.floor(width / CELL)), Math.max(1, Math.floor(height / CELL)), { fit: 'fill', kernel: 'cubic' })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return data;
};

/** As the approved pictures are kept: half as wide, so that they weigh little in the repository. */
const light = async (picture) => { const { width } = await sharp(picture).metadata(); return sharp(picture).resize(Math.round(width / 2)).webp({ quality: 72 }).toBuffer(); };

const asWideAs = async (kept, now) => {
  const [a, b] = await Promise.all([sharp(kept).metadata(), sharp(now).metadata()]);
  return a.width === b.width ? kept : sharp(kept).resize(b.width, Math.round(a.height * b.width / a.width), { fit: 'fill' }).png().toBuffer();
};

/** @returns {Promise<{ share: number, taller: number, cells: { x: number, y: number }[], cell: number }>} `share`: the part of the page that looks different, from 0 to 1. */
async function compare(kept, now) {
  const approved = await asWideAs(kept, now);
  // Today's picture goes the same way as the approved one did. Made small and light, the edge of a yellow button on white or of a roof tile
  // comes out a little different, and that is not the page (31 December 2026).
  const today = approved === kept ? now : await asWideAs(await light(now), now);
  const [a, b] = await Promise.all([sharp(approved).metadata(), sharp(today).metadata()]);
  const [width, height] = [a.width, Math.min(a.height, b.height)];
  const [was, is] = await Promise.all([small(approved, width, height), small(today, width, height)]);
  const across = Math.max(1, Math.floor(width / CELL));
  const cells = [];
  for (let i = 0; i < was.length; i += 3) {
    const apart = Math.max(Math.abs(was[i] - is[i]), Math.abs(was[i + 1] - is[i + 1]), Math.abs(was[i + 2] - is[i + 2]));
    if (apart > APART) cells.push({ x: ((i / 3) % across) * CELL, y: Math.floor(i / 3 / across) * CELL });
  }
  return { share: cells.length / (was.length / 3), taller: b.height - a.height, cells, cell: CELL };
}

/** The approved picture, the new one, and the new one with what changed marked in red. */
async function sideBySide(kept, now, { cells, cell }) {
  const approved = await asWideAs(kept, now);
  const [a, b] = await Promise.all([sharp(approved).metadata(), sharp(now).metadata()]);
  const height = Math.max(a.height, b.height);
  const marks = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${b.width}" height="${b.height}">${cells.map(({ x, y }) => `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#ff2a1f" fill-opacity=".55"/>`).join('')}</svg>`);
  const marked = await sharp(now).composite([{ input: marks }]).png().toBuffer();
  const [was, is] = await Promise.all([sharp(approved).png().toBuffer(), sharp(now).png().toBuffer()]);
  return sharp({ create: { width: a.width + b.width * 2 + 32, height, channels: 3, background: '#808080' } })
    .composite([{ input: was, left: 0, top: 0 }, { input: is, left: a.width + 16, top: 0 }, { input: marked, left: a.width + b.width + 32, top: 0 }])
    .webp({ quality: 80 }).toBuffer();
}

module.exports = { compare, sideBySide, light, CELL };
