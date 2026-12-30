const MAX = 5 * 1024 * 1024;

/** Read text only, lazily. Never upload a file, follow embedded links, load a remote font or render active content. */
export async function cvText(file: File): Promise<string> {
  if (file.size > MAX) throw Error();
  if (/\.txt$/i.test(file.name)) return (await file.text()).slice(0,60000);
  if (/\.docx$/i.test(file.name)) {
    const { Unzip, UnzipInflate, strFromU8 } = await import('fflate');
    const pieces: Uint8Array[] = [];
    let bytes = 0;
    const zip = new Unzip(entry => {
      if (entry.name !== 'word/document.xml') return;
      entry.ondata = (err, chunk) => {
        if (err || (bytes += chunk.byteLength) > MAX) throw Error();
        pieces.push(chunk);
      };
      entry.start();
    });
    zip.register(UnzipInflate);
    const raw = new Uint8Array(await file.arrayBuffer());
    for (let n = 0; n < raw.length; n += 4096) zip.push(raw.subarray(n, n+4096), n+4096 >= raw.length);
    const buffer = new Uint8Array(bytes);
    let at = 0;
    for (const part of pieces) { buffer.set(part, at); at += part.length; }
    const xml = strFromU8(buffer);
    if (!xml || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error();
    const doc = new DOMParser().parseFromString(xml,'application/xml');
    return Array.from(doc.getElementsByTagNameNS('*','p'), p => Array.from(p.getElementsByTagNameNS('*','t'), t => t.textContent).join('')).join('\n').slice(0,60000);
  }
  if (!/\.pdf$/i.test(file.name)) throw Error();
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()), useWorkerFetch: false, useWasm:false, disableFontFace:true });
  try {
    const doc = await task.promise;
    let text = '';
    for (let n = 1; n <= Math.min(doc.numPages, 20) && text.length < 60000; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      for (const item of content.items) if ('str' in item) text += item.str + (item.hasEOL ? '\n' : ' ');
      text += '\n';
      page.cleanup();
    }
    return text.slice(0,60000);
  } finally { await task.destroy(); }
}
