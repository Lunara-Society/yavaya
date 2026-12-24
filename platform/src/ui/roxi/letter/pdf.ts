/**
 * A PDF of pictures, one a page: the smallest one that every telephone and
 * every office opens. The format is in ISO 32000-1, 7.5 (file structure) and
 * 7.4.8 (JPEG inside a PDF).
 */
export type Picture = { jpeg: Uint8Array; width: number; height: number };
/** Letter size, in points: 72 an inch. */
const PAPER = { width: 612, height: 792 };

export function pdfOf(pictures: readonly Picture[]): Uint8Array {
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
  // Three objects for each page: the page, what it draws, and the picture.
  const page = (i: number) => 3 + i * 3;
  put('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pictures.length} /Kids [${pictures.map((_, i) => `${page(i)} 0 R`).join(' ')}] >>`);
  pictures.forEach(({ jpeg, width, height }, i) => {
    const draw = text.encode(`q ${PAPER.width} 0 0 ${PAPER.height} 0 0 cm /P Do Q`);
    object(page(i), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAPER.width} ${PAPER.height}] /Resources << /XObject << /P ${page(i) + 2} 0 R >> >> /Contents ${page(i) + 1} 0 R >>`);
    object(page(i) + 1, `<< /Length ${draw.length} >>`, draw);
    object(page(i) + 2, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  });
  const start = size;
  const count = offsets.length;
  put(`xref\n0 ${count}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  const out = new Uint8Array(size);
  let at = 0;
  parts.forEach((part) => { out.set(part, at); at += part.length; });
  return out;
}
