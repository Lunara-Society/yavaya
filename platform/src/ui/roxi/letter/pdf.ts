/**
 * A PDF of pictures: the smallest one that every telephone and
 * every office opens. The format is in ISO 32000-1, 7.5 (file structure) and
 * 7.4.8 (JPEG inside a PDF).
 */
export type Picture = { jpeg: Uint8Array; width: number; height: number };
/** Letter size, in points: 72 an inch. */
export const PAPER = { width: 612, height: 792 };
/** A picture in its place on the sheet, in points from its lower left corner. */
export type Placed = Picture & { x: number; y: number; wide: number; tall: number };
export type Sheet = { width: number; height: number; pictures: readonly Placed[] };

export const pdfOf = (pictures: readonly Picture[]): Uint8Array => pdfOfSheets(pictures.map((picture) => ({ ...PAPER, pictures: [{ ...picture, x: 0, y: 0, wide: PAPER.width, tall: PAPER.height }] })));

export function pdfOfSheets(sheets: readonly Sheet[]): Uint8Array {
  const text = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const put = (part: Uint8Array | string) => { const bytes = typeof part === 'string' ? text.encode(part) : part; parts.push(bytes); size += bytes.length; };
  const object = (n: number, body: string, stream?: Uint8Array) => {
    offsets[n] = size;
    put(`${n} 0 obj\n${body}\n`);
    if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); }
    put('endobj\n');
  };
  // The objects of each sheet, one after another: the sheet, what it draws, and its pictures.
  const first: number[] = [];
  let next = 3;
  for (const { pictures } of sheets) { first.push(next); next += 2 + pictures.length; }
  put('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${sheets.length} /Kids [${first.map((n) => `${n} 0 R`).join(' ')}] >>`);
  const short = (value: number) => String(Math.round(value * 100) / 100);
  sheets.forEach(({ width, height, pictures }, i) => {
    const n = first[i]!;
    const draw = text.encode(pictures.map(({ x, y, wide, tall }, k) => `q ${short(wide)} 0 0 ${short(tall)} ${short(x)} ${short(y)} cm /P${k} Do Q`).join('\n'));
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << ${pictures.map((_, k) => `/P${k} ${n + 2 + k} 0 R`).join(' ')} >> >> /Contents ${n + 1} 0 R >>`);
    object(n + 1, `<< /Length ${draw.length} >>`, draw);
    pictures.forEach(({ jpeg, width: across, height: down }, k) => object(n + 2 + k, `<< /Type /XObject /Subtype /Image /Width ${across} /Height ${down} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg));
  });
  const start = size;
  const count = offsets.length;
  put(`xref\n0 ${count}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  const out = new Uint8Array(size);
  let at = 0;
  parts.forEach((part) => { out.set(part, at); at += part.length; });
  return out;
}
