/**
 * From the owner's photograph of Roxi to the pictures that the site serves: `cd platform && node ../tools/roxi/fotos.mjs`.
 *
 * Nothing of her is drawn, painted or changed: the photograph is cut and made smaller, one cut for each place where she is seen
 * and no larger than a good telephone needs there. Never enlarged. What makes her belong to the night of the page is the page's own
 * shade over the edges (`.cy-arch` in platform/src/ui/ciudad/portada.css), and not the picture.
 */
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const sharp = createRequire(path.join(here, '../../platform/package.json'))('sharp');
const PHOTO = path.join(here, 'roxi-arco.png');
const OUT = path.join(here, '../../platform/public/roxi');
/** The photograph that the owner sent on 1 January 2027. Another one is another decision of his. */
const HIS = 'a3f2ff6087c78341d1e8ce94e25472f011ea4ec7dab15d105316d26ce097c872';

/** left, top, width and height in the photograph (1440 × 3088), and the widths that are served. */
const CUTS = {
  /** Her face, in a circle. */
  cara: { at: [377, 0, 580, 580], widths: [184], types: ['webp'] },
  /** From her hair to her collar, for a narrow place: it ends above the name on her jacket, so that YAVAYA is never cut in half. */
  busto: { at: [380, 0, 560, 683], widths: [560], types: ['webp'] },
  /** To her belt, for a card: the name is whole in it. */
  retrato: { at: [64, 0, 1206, 1340], widths: [900], types: ['webp'] },
  /** Under the arch, for the first page: to her belt on a telephone, to her hands on anything wider. */
  'arco-m': { at: [150, 0, 1140, 1311], widths: [720, 1140], types: ['avif', 'webp'] },
  arco: { at: [0, 0, 1440, 1870], widths: [960, 1440], types: ['avif', 'webp'] },
};

const found = createHash('sha256').update(readFileSync(PHOTO)).digest('hex');
if (found !== HIS) throw new Error(`roxi-arco.png is not the photograph that the owner sent (${found})`);
for (const [name, { at: [left, top, width, height], widths, types }] of Object.entries(CUTS)) {
  for (const wide of widths) {
    if (wide > width) throw new Error(`${name}: ${wide} is wider than its cut`);
    const cut = sharp(PHOTO).extract({ left, top, width, height }).resize({ width: wide, kernel: 'lanczos3' });
    // Made smaller, a photograph loses a little of its edge: it gets that back, and no more.
    if (wide < width) cut.sharpen({ sigma: 0.55, m1: 0.5, m2: 1.6 });
    for (const type of types) {
      const file = path.join(OUT, `${name}-${wide}.${type}`);
      await (type === 'avif' ? cut.clone().avif({ quality: 58, effort: 7 }) : cut.clone().webp({ quality: 84, effort: 6, smartSubsample: true })).toFile(file);
      console.log(`${name}-${wide}.${type}`, `${wide}×${Math.round((wide * height) / width)}`, `${(statSync(file).size / 1024).toFixed(1)} KB`);
    }
  }
}
