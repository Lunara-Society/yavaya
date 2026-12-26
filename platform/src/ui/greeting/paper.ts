import { cover, SERIF, sheet } from '@/ui/estudio3d/ink';

/**
 * Papel picado: one flag of tissue paper for each letter, with the letter and its lace really cut out, so that whatever is
 * behind is seen through it. Each flag is drawn once, by night and by day; the scene (scene.ts) only moves and lights them.
 */
type Pen = CanvasRenderingContext2D;
export type Flag = { night: HTMLCanvasElement; day: HTMLCanvasElement; width: number; height: number };
/** Tissue paper as it is sold: two of the same colour never hang together. No yellow: with the sun behind, its letter is lost. */
const PAPERS = ['#e0307a', '#f08a10', '#0f9c8a', '#ee4426', '#2a78cc', '#7b3f9e', '#5c9f2b'] as const;
/** What the paper becomes before the sun comes up. */
const NIGHT = 'rgb(16 24 56 / 0.5)';

const petal = (pen: Pen, x: number, y: number, long: number, wide: number, turn: number) => {
  pen.save(); pen.translate(x, y); pen.rotate(turn);
  pen.beginPath(); pen.moveTo(0, 0); pen.quadraticCurveTo(wide, -long / 2, 0, -long); pen.quadraticCurveTo(-wide, -long / 2, 0, 0); pen.fill();
  pen.restore();
};
const diamond = (pen: Pen, x: number, y: number, r: number) => { pen.beginPath(); pen.moveTo(x, y - r); pen.lineTo(x + r * 0.72, y); pen.lineTo(x, y + r); pen.lineTo(x - r * 0.72, y); pen.fill(); };

/** The outline: straight sides and a scalloped hem. */
function outline(pen: Pen, w: number, h: number, hem: number, bites: number): void {
  const bite = w / bites;
  pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(w, 0); pen.lineTo(w, h - hem);
  for (let i = bites; i > 0; i -= 1) pen.quadraticCurveTo((i - 0.5) * bite, h + hem * 0.9, (i - 1) * bite, h - hem);
  pen.closePath(); pen.fill();
}

function cut(letter: string, color: string, w: number, h: number, seed: number): HTMLCanvasElement {
  return sheet(w, h, (pen) => {
    const [hem, bites] = [w * 0.13, w > 90 ? 6 : 5];
    pen.fillStyle = color;
    outline(pen, w, h, hem, bites);
    // Folds: the paper was kept folded in four, and it shows.
    pen.globalCompositeOperation = 'source-atop';
    pen.fillStyle = 'rgb(255 255 255 / 0.1)'; pen.fillRect(0, 0, w / 2, h);
    pen.fillStyle = 'rgb(0 0 0 / 0.07)'; pen.fillRect(0, h * 0.5, w, h);
    for (let i = 0; i < 5; i += 1) { const x = ((seed * 37 + i * 61) % 100) / 100 * w; pen.fillStyle = i % 2 ? 'rgb(255 255 255 / 0.05)' : 'rgb(0 0 0 / 0.05)'; pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x + w * 0.16, 0); pen.lineTo(x - w * 0.1, h); pen.lineTo(x - w * 0.2, h); pen.fill(); }
    // Now the scissors.
    pen.globalCompositeOperation = 'destination-out';
    pen.fillStyle = '#000';
    const edge = w * 0.085;
    const holes = Math.round((h - hem * 2) / (w * 0.155));
    for (let i = 0; i < holes; i += 1) { const y = edge * 1.7 + (i + 0.5) * ((h - hem - edge * 2.1) / holes); diamond(pen, edge, y, w * 0.042); diamond(pen, w - edge, y, w * 0.042); }
    for (let i = 0; i < bites; i += 1) { const x = (i + 0.5) * (w / bites); pen.beginPath(); pen.arc(x, h - hem * 0.92, w * 0.036, 0, 7); pen.fill(); petal(pen, x, h - hem * 1.5, w * 0.085, w * 0.035, 0); }
    // The letter, as large as the lace lets it be.
    const [top, bottom] = [h * 0.13, h - hem * 2.15];
    pen.textAlign = 'center'; pen.textBaseline = 'alphabetic';
    let size = (bottom - top) * 1.18;
    pen.font = `900 ${size}px ${SERIF}`;
    const wide = pen.measureText(letter).width;
    if (wide > w * 0.68) size *= (w * 0.68) / wide;
    pen.font = `900 ${size}px ${SERIF}`;
    const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = pen.measureText(letter);
    const base = (top + bottom) / 2 + (up - down) / 2;
    // The edge of the cut catches the light: it is what tells a letter from the sky when both are of one colour.
    pen.globalCompositeOperation = 'source-atop'; pen.lineJoin = 'round';
    pen.strokeStyle = 'rgb(255 255 255 / 0.5)'; pen.lineWidth = Math.max(2, w * 0.05); pen.strokeText(letter, w / 2, base);
    pen.globalCompositeOperation = 'destination-out';
    pen.fillText(letter, w / 2, base);
    pen.globalCompositeOperation = 'source-over';
  });
}

const dark = (paper: HTMLCanvasElement): HTMLCanvasElement => sheet(paper.width, paper.height, (pen, w, h) => { pen.drawImage(paper, 0, 0); pen.globalCompositeOperation = 'source-atop'; pen.fillStyle = NIGHT; pen.fillRect(0, 0, w, h); });

export function flag(letter: string, index: number, width: number, height: number, scale: number): Flag {
  const day = cut(letter, PAPERS[index % PAPERS.length]!, width * scale, height * scale, index + 1);
  return { day, night: dark(day), width, height };
}

/** Their photo on card, hung by two pegs. */
export function photograph(photo: HTMLCanvasElement, width: number, height: number, scale: number): Flag {
  const day = sheet(width * scale, height * scale, (pen, w, h) => {
    const edge = w * 0.06;
    pen.fillStyle = '#fbf4e4'; pen.fillRect(0, 0, w, h);
    cover(pen, photo, edge, edge, w - edge * 2, h - edge * 2.6);
    pen.strokeStyle = 'rgb(60 40 20 / 0.25)'; pen.lineWidth = Math.max(1, scale); pen.strokeRect(edge, edge, w - edge * 2, h - edge * 2.6);
  });
  return { day, night: dark(day), width, height };
}
