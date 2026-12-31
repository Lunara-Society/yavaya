import { describe, expect, it } from 'vitest';
import { papersWords } from '@/i18n/papers';
import { papersIn } from '@/server/domains/roxi/writing/papers';
import { talk } from '@/server/domains/roxi/writing/talk';
import { clean, findPaper, isCard, sizeOf, straighten, turned, WHOLE, type Corners, type Dots } from '@/ui/papers/scan';
import { sheetsOf, type Made } from '@/ui/papers/sheets';
import { pdfOfSheets } from '@/ui/roxi/letter/pdf';

/** "Tus papeles en un PDF" (docs/roxi/PAPERS.md). */
const about = { locale: 'es' as const, today: new Date('2026-12-31T00:00:00Z'), place: 'web' as const };

/** A white sheet with lines of ink on a table, with its light falling from one side: what is known is where its corners are. */
function photo(corners: Corners, width = 320, height = 240): Dots {
  const data = new Uint8ClampedArray(width * height * 4);
  const [a, b, c, d] = corners;
  const side = ([px, py]: readonly [number, number], [qx, qy]: readonly [number, number], x: number, y: number) => (qx - px) * (y - py) - (qy - py) * (x - px);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const inside = side(a, b, x, y) >= 0 && side(b, c, x, y) >= 0 && side(c, d, x, y) >= 0 && side(d, a, x, y) >= 0;
    const light = 0.55 + (0.45 * x) / width;
    const grain = ((x * 7919 + y * 104_729) % 13) - 6;
    const ink = inside && (y - Math.round(x * 0.1)) % 14 < 3 && side(a, b, x, y) > 4000 && side(c, d, x, y) > 4000 && side(d, a, x, y) > 4000 && side(b, c, x, y) > 4000;
    const at = (y * width + x) * 4;
    const [r, g, bl] = ink ? [40, 40, 50] : inside ? [246, 243, 236] : [128, 86, 52];
    data.set([(r + grain) * light, (g + grain) * light, (bl + grain) * light, 255], at);
  }
  return { data, width, height };
}
const TILTED: Corners = [[70, 30], [262, 48], [248, 214], [52, 200]];

describe('the paper in the photo', () => {
  it('is found where it is', () => {
    const found = findPaper(photo(TILTED));
    expect(found).not.toBeNull();
    found!.forEach(([x, y], i) => expect(Math.hypot(x - TILTED[i]![0], y - TILTED[i]![1]), `corner ${i}`).toBeLessThan(8));
  });
  it('is not made up where there is none', () => {
    expect(findPaper(photo([[-9, -9], [-8, -9], [-8, -8], [-9, -8]]))).toBeNull();
  });
  it('is seen from the front, and its shadow goes', () => {
    const from = photo(TILTED);
    const { width, height } = sizeOf(TILTED, 400);
    expect([width, height]).toEqual([196, 171]);
    const flat = clean(straighten(from, TILTED, width, height), 'clean');
    const at = (x: number, y: number) => flat.data[(y * width + x) * 4]!;
    // The margin on the dark side and on the light side: both are white now.
    for (const [x, y] of [[8, 85], [width - 9, 85], [90, 6]] as const) expect(at(x, y), `${x},${y}`).toBeGreaterThan(245);
    let dark = 0;
    for (let i = 0; i < flat.data.length; i += 4) if (flat.data[i]! < 90) dark += 1;
    expect(dark).toBeGreaterThan(width * height * 0.05);
  });
  it('a flat photo stays as it is, and four turns are none', () => {
    const from = photo(TILTED);
    const same = straighten(from, WHOLE(320, 240), 320, 240);
    let off = 0;
    for (let i = 0; i < same.data.length; i += 1) off = Math.max(off, Math.abs(same.data[i]! - from.data[i]!));
    expect(off).toBeLessThanOrEqual(3);
    const once = turned(from);
    expect([once.width, once.height]).toEqual([240, 320]);
    expect(once.data.slice(0, 4)).toEqual(from.data.slice(239 * 320 * 4, 239 * 320 * 4 + 4));
    expect(turned(turned(turned(once))).data).toEqual(from.data);
  });
  it('an identity card is known by its shape, and no sheet of paper is taken for one', () => {
    expect(isCard([[0, 0], [856, 0], [856, 540], [0, 540]])).toBe(true);
    // From a telephone that leans.
    expect(isCard([[60, 20], [790, 0], [856, 480], [0, 500]])).toBe(true);
    // Letter standing and lying, and legal, which is almost as long as a card.
    for (const [width, height] of [[850, 1100], [1100, 850], [850, 1400], [210, 297]] as const) expect(isCard(WHOLE(width, height)), `${width}x${height}`).toBe(false);
  });
});

describe('the sheets of the PDF', () => {
  const made = (width: number, height: number, card = false): Made => ({ jpeg: new Uint8Array([1, 2]), width, height, card });
  it('a letter fills its sheet, a receipt keeps its shape with a margin, and what lies is on a sheet that lies', () => {
    const [letter, receipt, lying] = sheetsOf([made(1700, 2200), made(500, 1800), made(2200, 1700)], true);
    expect(letter).toMatchObject({ width: 612, height: 792, pictures: [{ x: 0, y: 0, wide: 612, tall: 792 }] });
    expect(receipt!.pictures[0]!.tall).toBeCloseTo(736); expect(receipt!.pictures[0]!.wide / receipt!.pictures[0]!.tall).toBeCloseTo(500 / 1800);
    expect(lying).toMatchObject({ width: 792, height: 612 });
  });
  it('the two sides of a card go on one sheet, in their real size, and only if they want', () => {
    const three = [made(1000, 630, true), made(1000, 630, true), made(1700, 2200)];
    const sheets = sheetsOf(three, true);
    expect(sheets).toHaveLength(2);
    const [front, back] = sheets[0]!.pictures;
    // 85.6 mm are 242.6 points.
    expect(front!.wide / 72 * 25.4).toBeCloseTo(85.6, 1);
    expect(front!.tall / 72 * 25.4).toBeCloseTo(53.98, 1);
    expect(front!.y).toBeGreaterThan(back!.y + back!.tall);
    expect(sheetsOf(three, false)).toHaveLength(3);
  });
  it('is a PDF whose table says where each thing is', () => {
    const pdf = Buffer.from(pdfOfSheets(sheetsOf([made(1000, 630, true), made(1000, 630, true), made(500, 1800)], true))).toString('latin1');
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf).toContain('/Count 2');
    expect(pdf.match(/\/Subtype \/Image/g)).toHaveLength(3);
    const table = pdf.slice(Number(pdf.match(/startxref\n(\d+)/)![1]));
    [...table.matchAll(/(\d{10}) 00000 n/g)].forEach(([, at], i) => expect(pdf.slice(Number(at)).startsWith(`${i + 1} 0 obj`), `object ${i + 1}`).toBe(true));
  });
});

describe('asked of Roxi', () => {
  it.each(['¿cómo paso unas fotos a PDF?', 'quiero escanear mi cédula', 'me piden los papeles en un solo archivo', 'juntar varias fotos en un PDF', 'necesito mandar mi título en pdf', 'como hago un pdf con las fotos de mis documentos', 'cómo escaneo un documento con el celular', 'fotos a pdf', 'I want to turn my photos into a PDF'])('knows "%s"', (text) => {
    expect(papersIn(text)).toBe(true);
    expect(talk([text], about)).toMatchObject({ do: 'papers' });
  });
  it.each(['no puedo abrir un pdf', 'necesito el pdf de mi factura de luz', '¿cómo firmo un pdf?', 'quiero una carta de renuncia', 'vendo un escáner', 'mándame una foto', '¿qué papeles llevo para la cédula?', 'se me perdió la cédula', 'cómo escaneo un código QR', 'hazme una imagen para vender pan', 'pasar un pdf a word', 'quiero hacer un contrato'])('leaves "%s" to whoever knows', (text) => expect(papersIn(text)).toBe(false));
  it('says it in both languages without leaving anything out', () => {
    for (const locale of ['es', 'en'] as const) expect(JSON.stringify(papersWords(locale))).not.toMatch(/undefined|""/);
  });
});
