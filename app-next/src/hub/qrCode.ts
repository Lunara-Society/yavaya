import make from 'qrcode-generator';

/** A code any phone's camera reads, as one drawing: a square of ink per dark cell. */
export type QrDrawing = { size: number; path: string };

export function qrPath(text: string): QrDrawing {
  const code = make(0, 'M');
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  const cells = Array.from({ length: size * size }, (_, i) => i).filter((i) => code.isDark(Math.floor(i / size), i % size));
  return { size, path: cells.map((i) => `M${i % size} ${Math.floor(i / size)}h1v1h-1z`).join('') };
}

/** The same code for a printed page. */
export const qrSvg = (text: string, side: string): string => {
  const { size, path } = qrPath(text);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${side}" height="${side}" shape-rendering="crispEdges"><path d="${path}" fill="#15110a"/></svg>`;
};
