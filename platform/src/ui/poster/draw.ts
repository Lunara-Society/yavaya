import type { PosterShape } from '@/config/poster';
import { cover, SANS, SERIF } from '@/ui/estudio3d/ink';
import type { Layout, Palette } from './looks';

/**
 * A poster, drawn on the telephone of whoever makes it (docs/roxi/POSTER.md). Everything is measured in units of a page 1,080
 * wide, so that the little one that is chosen and the big one that is printed are the same picture.
 *
 * What is written decides how big it is written: the blocks are measured together and made smaller together, so a short
 * title is enormous and a long one still fits, with the same proportions between them.
 */
type Pen = CanvasRenderingContext2D;
export type Row = { name: string; price: string };
export type Poster = {
  layout: Layout; palette: Palette; shape: PosterShape;
  title: string; line: string; price: string; rows: readonly Row[]; foot: string;
  /** Who made it, small, if they leave it. */
  credit: string;
  photo: HTMLCanvasElement | null;
  /** Which part of the photo is seen when it does not all fit: 0 is the top or the left, 1 the bottom or the right. */
  focus: number;
};
type Box = { x: number; y: number; w: number; h: number };
type Side = 'left' | 'center';

/** What WhatsApp lays over a status, above and below, and what a printer leaves white: nothing is written there. In units. */
const EDGE: Record<PosterShape, { side: number; top: number; bottom: number }> = {
  status: { side: 84, top: 176, bottom: 214 },
  post: { side: 76, top: 78, bottom: 74 },
  page: { side: 96, top: 100, bottom: 96 },
};

/** The lines of a text at a size, as even as they can be: a last line with one word looks like a mistake. */
function rowsOf(pen: Pen, text: string, width: number): string[] {
  const all = text.split(/\s+/).filter(Boolean);
  const at = (most: number): string[] => {
    const rows: string[] = [];
    let row = '';
    for (const word of all) {
      const next = row ? `${row} ${word}` : word;
      if (!row || pen.measureText(next).width <= most) row = next; else { rows.push(row); row = word; }
    }
    if (row) rows.push(row);
    return rows;
  };
  const rows = at(width);
  if (rows.length < 2 || rows.length > 5) return rows;
  let [low, high] = [width / 2, width];
  for (let i = 0; i < 7; i += 1) { const middle = (low + high) / 2; if (at(middle).length > rows.length) low = middle; else high = middle; }
  return at(high);
}
const widest = (pen: Pen, rows: readonly string[]): number => Math.max(...rows.map((row) => pen.measureText(row).width));

type Block = { /** How tall it is with everything `k` times as big. */ tall: (k: number) => number; draw: (y: number, k: number) => void; /** Before it. */ gap: number };

/** Letters with something under the line. Matches "hoy" and "¿Qué"; rejects "Cerrado". Tester: https://regex101.com/?flavor=javascript&regex=%5Bgjpqy%2C%3BQ%5D */
const HANGS = /[gjpqy,;Q]/;
type Style = { face: string; weight: number; size: number; color: string; most: number; leading: number; space?: number; side: Side; gap: number };
function written(pen: Pen, text: string, box: Box, u: number, style: Style): Block | null {
  if (!text) return null;
  const set = (k: number): { size: number; rows: string[] } => {
    for (let size = style.size * u * k; ; size *= 0.95) {
      pen.font = `${style.weight} ${size}px ${style.face}`;
      pen.letterSpacing = `${(style.space ?? 0) * size}px`;
      const rows = rowsOf(pen, text, box.w);
      if ((rows.length <= style.most && widest(pen, rows) <= box.w) || size < 9 * u) return { size, rows };
    }
  };
  return {
    gap: style.gap,
    tall: (k) => { const { size, rows } = set(k); return size * (0.78 + (rows.length - 1) * style.leading + (HANGS.test(rows[rows.length - 1] ?? '') ? 0.21 : 0.03)); },
    draw: (y, k) => {
      const { size, rows } = set(k);
      pen.fillStyle = style.color;
      pen.textAlign = style.side;
      pen.textBaseline = 'alphabetic';
      rows.forEach((row, i) => pen.fillText(row, style.side === 'center' ? box.x + box.w / 2 : box.x, y + size * (0.78 + i * style.leading)));
      pen.letterSpacing = '0px';
    },
  };
}

/** The price on its plate, a little tilted, as somebody pins it: the one thing that has to be seen first after the name. */
function plate(pen: Pen, price: string, u: number, { ground, color, size, tilt }: { ground: string; color: string; size: number; tilt: number }, most: number): { w: number; h: number; draw: (x: number, y: number) => void } {
  let at = size * u;
  const pad = () => at * 0.4;
  pen.letterSpacing = '0px';
  for (;; at *= 0.95) { pen.font = `800 ${at}px ${SANS}`; if (pen.measureText(price).width + pad() * 2 <= most || at < 14 * u) break; }
  const [w, h] = [pen.measureText(price).width + pad() * 2, at * 1.5];
  return {
    w, h,
    draw: (x, y) => {
      pen.save();
      pen.translate(x + w / 2, y + h / 2); pen.rotate((tilt * Math.PI) / 180);
      pen.fillStyle = ground;
      pen.beginPath(); pen.roundRect(-w / 2, -h / 2, w, h, at * 0.16); pen.fill();
      pen.font = `800 ${at}px ${SANS}`; pen.fillStyle = color; pen.textAlign = 'center'; pen.textBaseline = 'alphabetic';
      pen.fillText(price, 0, at * 0.35);
      pen.restore();
    },
  };
}
const plateBlock = (made: ReturnType<typeof plate>, box: Box, side: Side, gap: number): Block => ({ gap, tall: () => made.h, draw: (y) => made.draw(side === 'center' ? box.x + (box.w - made.w) / 2 : box.x, y) });

/** Names on the left and prices on the right with a line of dots, as on the wall of every comedor. Without prices, a plain list. */
function listed(pen: Pen, rows: readonly Row[], box: Box, u: number, { color, dots, side, gap }: { color: string; dots: string; side: Side; gap: number }): Block | null {
  if (!rows.length) return null;
  const priced = rows.some(({ price }) => price);
  const set = (k: number): number => {
    for (let size = 56 * u * k; ; size *= 0.95) {
      pen.font = `600 ${size}px ${SANS}`;
      const names = rows.map(({ name }) => pen.measureText(name).width);
      pen.font = `800 ${size}px ${SANS}`;
      if (rows.every(({ price }, i) => names[i]! + (price ? pen.measureText(price).width + size * 2 : 0) <= box.w) || size < 9 * u) return size;
    }
  };
  return {
    gap,
    tall: (k) => set(k) * (rows.length * 1.62 - 0.6),
    draw: (y, k) => {
      const size = set(k);
      pen.letterSpacing = '0px'; pen.textBaseline = 'alphabetic';
      rows.forEach(({ name, price }, i) => {
        const line = y + size * (0.8 + i * 1.62);
        pen.fillStyle = color;
        pen.font = `600 ${size}px ${SANS}`;
        pen.textAlign = !priced && side === 'center' ? 'center' : 'left';
        pen.fillText(name, !priced && side === 'center' ? box.x + box.w / 2 : box.x, line);
        if (!price) return;
        const from = box.x + pen.measureText(name).width + size * 0.4;
        pen.font = `800 ${size}px ${SANS}`;
        const to = box.x + box.w - pen.measureText(price).width - size * 0.4;
        pen.textAlign = 'right'; pen.fillText(price, box.x + box.w, line);
        pen.fillStyle = dots;
        for (let x = to; x > from; x -= size * 0.34) pen.fillRect(x - size * 0.07, line - size * 0.1, size * 0.09, size * 0.09);
      });
    },
  };
}

const SMALLEST = 0.3;
/** All of them one under the other inside a box, as big as they fit together. `tallest`: how much bigger they may grow when there is room to spare. Gives back where they begin and end. */
function stack(blocks: ReadonlyArray<Block | null>, box: Box, u: number, where: 'top' | 'middle' | 'bottom', dry = false, tallest = 1): { from: number; to: number } {
  const some = blocks.filter((block): block is Block => block !== null);
  const total = (k: number) => some.reduce((all, block, i) => all + block.tall(k) + (i ? block.gap * u * k : 0), 0);
  let k = tallest;
  while (k > SMALLEST && total(k) > box.h) k *= 0.96;
  const tall = total(k);
  let y = box.y + (where === 'top' ? 0 : where === 'middle' ? Math.max(0, (box.h - tall) / 2) : Math.max(0, box.h - tall));
  const from = y;
  if (!dry) some.forEach((block, i) => { y += i ? block.gap * u * k : 0; block.draw(y, k); y += block.tall(k); });
  return { from, to: from + tall };
}

/** So big that a whole number of rows fills it: half a diamond at the edge of a cloth looks torn. */
const whole = (tall: number, about: number): number => tall / Math.max(1, Math.round(tall / about));
/** Stepped diamonds, as they are woven on a backstrap loom. One row of them is a border; many are a cloth. */
function weave(pen: Pen, { x, y, w, h }: Box, colors: readonly string[], size: number): void {
  const cell = size / 9;
  pen.save();
  pen.beginPath(); pen.rect(x, y, w, h); pen.clip();
  const across = Math.ceil(w / size / 2) + 1;
  const down = Math.ceil(h / size);
  for (let row = 0; row < down; row += 1) {
    for (let col = -across; col <= across; col += 1) {
      const [cx, cy] = [x + w / 2 + (col + (row % 2) / 2) * size, y + (h - down * size) / 2 + (row + 0.5) * size];
      pen.fillStyle = colors[row % colors.length]!;
      for (let step = -4; step <= 4; step += 1) {
        const wide = 4 - Math.abs(step);
        // The eye of the diamond is left open.
        const eye = Math.abs(step) <= 1 ? 1 - Math.abs(step) : -1;
        const top = cy + (step - 0.5) * cell;
        if (eye < 0) pen.fillRect(cx - (wide + 0.5) * cell, top, (wide * 2 + 1) * cell, cell + 0.6);
        else { pen.fillRect(cx - (wide + 0.5) * cell, top, (wide - eye) * cell, cell + 0.6); pen.fillRect(cx + (eye + 0.5) * cell, top, (wide - eye) * cell, cell + 0.6); }
      }
    }
  }
  pen.restore();
}

/** Their photo, cut where they said. */
function shown(pen: Pen, photo: HTMLCanvasElement, focus: number, { x, y, w, h }: Box): void {
  const k = Math.max(w / photo.width, h / photo.height);
  const [across, down] = [w / k, h / k];
  pen.imageSmoothingQuality = 'high';
  if (focus === 0.5) return cover(pen, photo, x, y, w, h);
  pen.drawImage(photo, (photo.width - across) * focus, (photo.height - down) * focus, across, down, x, y, w, h);
}
const mix = (color: string, alpha: number): string => `${color}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
function door(pen: Pen, { x, y, w, h }: Box): void { pen.beginPath(); pen.moveTo(x, y + h); pen.lineTo(x, y + w / 2); pen.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); pen.lineTo(x + w, y + h); pen.closePath(); }

/** The photo in a doorway like those of our old towns, and what it says under it. */
function arch(pen: Pen, poster: Poster, box: Box, u: number, width: number, height: number): void {
  const { palette: { ground, ink, accent, onAccent }, title, line, price, rows, foot, photo, focus } = poster;
  pen.fillStyle = ground; pen.fillRect(0, 0, width, height);
  const status = poster.shape === 'status';
  const text = [
    written(pen, title, box, u, { face: SERIF, weight: 700, size: 148, color: ink, most: 3, leading: 0.98, space: -0.02, side: 'center', gap: 0 }),
    written(pen, line, box, u, { face: SANS, weight: 500, size: 46, color: ink, most: 4, leading: 1.3, side: 'center', gap: 36 }),
    listed(pen, rows, box, u, { color: ink, dots: accent, side: 'center', gap: 40 }),
  ];
  // The way to find them, in a band from side to side.
  const inner = { ...box, w: box.w };
  const call = written(pen, foot, inner, u, { face: SANS, weight: 700, size: 46, color: onAccent, most: 2, leading: 1.25, side: 'center', gap: 0 });
  const callTall = call ? call.tall(1) + (status ? 72 : 44) * u : 0;
  const callY = box.y + box.h - callTall;
  if (call) {
    pen.fillStyle = accent;
    pen.fillRect(0, callY, width, status ? callTall : height - callY);
    call.draw(callY + (status ? 36 : 50) * u, 1);
  }
  const free = { ...box, h: box.h - callTall - (call ? 44 * u : 0) };
  // At most this much for the words; the doorway takes the rest.
  const share = rows.length ? (rows.length > 4 ? 0.74 : 0.62) : photo ? 0.42 : 0.5;
  const words = { ...free, y: free.y + free.h * (1 - share), h: free.h * share };
  const { from } = stack(text, words, u, 'bottom', true);
  const high = Math.max(0, from - free.y - 52 * u);
  const wide = Math.min(box.w * (status ? 0.94 : 0.86), high * 0.98);
  const place = { x: box.x + (box.w - wide) / 2, y: free.y + 14 * u, w: wide, h: high - 14 * u };
  if (place.h > 150 * u) {
    door(pen, { x: place.x - 16 * u, y: place.y - 16 * u, w: place.w + 32 * u, h: place.h + 16 * u });
    pen.strokeStyle = accent; pen.lineWidth = 5 * u; pen.stroke();
    pen.save(); door(pen, place); pen.clip();
    if (photo) shown(pen, photo, focus, place);
    else { pen.fillStyle = accent; pen.fillRect(place.x, place.y, place.w, place.h); weave(pen, place, [mix(onAccent, 0.16), mix(ground, 0.5)], whole(place.h, place.w / 5)); }
    pen.restore();
    pen.fillStyle = accent; pen.fillRect(place.x - 40 * u, place.y + place.h, place.w + 80 * u, 10 * u);
    if (price) {
      const tag = plate(pen, price, u, photo ? { ground: accent, color: onAccent, size: 92, tilt: -5 } : { ground, color: ink, size: 132, tilt: -4 }, place.w * (photo ? 0.7 : 0.86));
      if (photo) tag.draw(Math.min(place.x + place.w - tag.w * 0.72, box.x + box.w - tag.w + 24 * u), place.y + place.h - tag.h * 1.05);
      else tag.draw(place.x + (place.w - tag.w) / 2, place.y + place.h * 0.56 - tag.h / 2);
    }
    stack(text, words, u, 'bottom');
  } else {
    // So much to say that there is no room for a doorway.
    stack([...text.slice(0, 1), ...(price ? [plateBlock(plate(pen, price, u, { ground: accent, color: onAccent, size: 84, tilt: -3 }, box.w * 0.7), box, 'center', 34)] : []), ...text.slice(1)], free, u, 'middle');
  }
}

/** Their photo from edge to edge, and the words on it. Without a photo, a woven cloth. */
function full(pen: Pen, poster: Poster, box: Box, u: number, width: number, height: number): void {
  const { palette: { ground, ink, accent, onAccent }, title, line, price, rows, foot, photo, focus } = poster;
  pen.fillStyle = ground; pen.fillRect(0, 0, width, height);
  const text = [
    price ? plateBlock(plate(pen, price, u, { ground: accent, color: onAccent, size: 96, tilt: -3 }, box.w * 0.8), box, 'left', 0) : null,
    written(pen, title, box, u, { face: SERIF, weight: 700, size: 164, color: ink, most: 4, leading: 0.96, space: -0.025, side: 'left', gap: 34 }),
    written(pen, line, box, u, { face: SANS, weight: 500, size: 46, color: ink, most: 4, leading: 1.3, side: 'left', gap: 36 }),
    listed(pen, rows, box, u, { color: ink, dots: accent, side: 'left', gap: 40 }),
    written(pen, foot, box, u, { face: SANS, weight: 700, size: 46, color: ink, most: 2, leading: 1.25, side: 'left', gap: 44 }),
  ];
  const words = { ...box, y: box.y + box.h * 0.2, h: box.h * 0.8 };
  const { from } = stack(text, words, u, 'bottom', true);
  if (photo) {
    // As much of the photo as the words leave, and under them its own colour: nobody reads on top of a crowd.
    const bare = Math.max(height * 0.3, from - 30 * u);
    shown(pen, photo, focus, { x: 0, y: 0, w: width, h: Math.min(height, bare + 330 * u) });
    const shade = pen.createLinearGradient(0, bare - 210 * u, 0, Math.min(height, bare + 330 * u));
    shade.addColorStop(0, mix(ground, 0)); shade.addColorStop(0.4, mix(ground, 0.62)); shade.addColorStop(0.68, mix(ground, 0.94)); shade.addColorStop(1, ground);
    pen.fillStyle = shade; pen.fillRect(0, bare - 210 * u, width, height - bare + 210 * u);
  } else {
    const cloth = Math.max(0, from - 64 * u);
    if (cloth > 90 * u) {
      pen.fillStyle = accent; pen.fillRect(0, 0, width, cloth);
      weave(pen, { x: 0, y: 0, w: width, h: cloth - 26 * u }, [ground, mix(onAccent, 0.3)], whole(cloth - 26 * u, width / 6));
      pen.fillStyle = ground; pen.fillRect(0, cloth - 26 * u, width, 10 * u);
    }
  }
  stack(text, words, u, 'bottom');
}

/** A sheet with its frame, all in the middle: for a menu, a notice or an invitation. */
function frame(pen: Pen, poster: Poster, box: Box, u: number, width: number, height: number): void {
  const { palette: { ground, ink, accent }, title, line, price, rows, foot, photo, focus, shape } = poster;
  pen.fillStyle = ground; pen.fillRect(0, 0, width, height);
  const m = 40 * u;
  pen.strokeStyle = accent;
  pen.lineWidth = 9 * u; pen.strokeRect(m, m, width - m * 2, height - m * 2);
  pen.lineWidth = 2.5 * u; pen.strokeRect(m + 17 * u, m + 17 * u, width - (m + 17 * u) * 2, height - (m + 17 * u) * 2);
  const inside = { x: box.x + 40 * u, y: box.y + (shape === 'status' ? 0 : 40 * u), w: box.w - 80 * u, h: box.h - (shape === 'status' ? 0 : 84 * u) };
  let room = inside;
  if (photo) {
    const tall = Math.min(inside.h * (rows.length ? 0.28 : 0.42), inside.w * 0.8);
    shown(pen, photo, focus, { ...inside, h: tall });
    room = { ...inside, y: inside.y + tall + 46 * u, h: inside.h - tall - 46 * u };
  }
  const border = (gap: number): Block => ({ gap, tall: (k) => 54 * u * k, draw: (y, k) => { const size = 54 * u * k; weave(pen, { x: width / 2 - size * 4.5, y, w: size * 9, h: size }, [accent], size); } });
  stack([
    photo ? null : border(0),
    written(pen, title, room, u, { face: SERIF, weight: 600, size: photo ? 124 : 150, color: ink, most: 4, leading: 1, space: -0.02, side: 'center', gap: 48 }),
    written(pen, line, room, u, { face: SANS, weight: 500, size: 46, color: ink, most: 5, leading: 1.34, side: 'center', gap: 40 }),
    listed(pen, rows, room, u, { color: ink, dots: accent, side: 'center', gap: 50 }),
    written(pen, price, room, u, { face: SANS, weight: 800, size: 118, color: accent, most: 1, leading: 1, space: -0.02, side: 'center', gap: 44 }),
    border(52),
    written(pen, foot, room, u, { face: SANS, weight: 700, size: 46, color: ink, most: 3, leading: 1.3, side: 'center', gap: 40 }),
  ], room, u, 'middle', false, 1.45);
}

/** Thick, gap, less thick, gap… */
const STRIPES = [30, 5, 20, 7, 12, 9, 6, 11, 2.5] as const;
/** Two blocks of colour and letters that are read from across the street. */
function block(pen: Pen, poster: Poster, box: Box, u: number, width: number, height: number): void {
  const { palette: { ground, ink, accent, onAccent }, title, line, price, rows, foot, photo, focus, shape } = poster;
  pen.fillStyle = ground; pen.fillRect(0, 0, width, height);
  const low = [
    written(pen, price, box, u, { face: SANS, weight: 800, size: 210, color: onAccent, most: 1, leading: 1, space: -0.045, side: 'left', gap: 0 }),
    written(pen, foot, box, u, { face: SANS, weight: 700, size: 46, color: onAccent, most: 3, leading: 1.25, side: 'left', gap: 42 }),
  ];
  const some = low.some(Boolean);
  const under = shape === 'status' ? height - box.y - box.h : 0;
  const pad = 62 * u;
  const most = { ...box, y: box.y + box.h * 0.6, h: box.h * 0.4 - (shape === 'status' ? pad * 0.4 : 0) };
  const lower = stack(low, most, u, 'bottom', true);
  const top = some ? lower.from - pad : box.y + box.h + under;
  if (some) { pen.fillStyle = accent; pen.fillRect(0, top, width, height - top); stack(low, most, u, 'bottom'); }
  let room: Box = { ...box, h: top - box.y - 56 * u };
  if (photo) {
    const tall = Math.min(top * (rows.length ? 0.34 : 0.52), width);
    shown(pen, photo, focus, { x: 0, y: 0, w: width, h: tall });
    room = { ...box, y: tall + 52 * u, h: top - tall - 104 * u };
  }
  const text = [
    written(pen, title, room, u, { face: SANS, weight: 800, size: photo ? 168 : 230, color: ink, most: 5, leading: 0.96, space: -0.045, side: 'left', gap: 0 }),
    written(pen, line, room, u, { face: SANS, weight: 500, size: 48, color: ink, most: 5, leading: 1.3, side: 'left', gap: 42 }),
    listed(pen, rows, room, u, { color: ink, dots: accent, side: 'left', gap: 44 }),
  ];
  if (!photo) {
    // The stripes of a blanket, thinner and thinner, down to where the words begin.
    const { from } = stack(text, room, u, 'bottom', true);
    const free = from - 84 * u;
    const unit = free / STRIPES.reduce((all, one) => all + one, 0);
    let y = 0;
    pen.fillStyle = accent;
    if (free > 130 * u) STRIPES.forEach((one, i) => { if (i % 2 === 0) pen.fillRect(0, y, width, one * unit); y += one * unit; });
  }
  stack(text, room, u, photo ? 'middle' : 'bottom');
}

const WAYS: Record<Layout, typeof arch> = { arch, full, frame, block };
/** On what the credit is written, for its colour. */
const ON_ACCENT: Record<Layout, (poster: Poster) => boolean> = { arch: ({ foot, shape }) => Boolean(foot) && shape !== 'status', full: () => false, frame: () => false, block: ({ price, foot }) => Boolean(price || foot) };

export function drawPoster(pen: Pen, poster: Poster, width: number, height: number): void {
  const u = width / 1080;
  const edge = EDGE[poster.shape];
  const signed = poster.credit ? 40 * u : 0;
  const box = { x: edge.side * u, y: edge.top * u, w: width - edge.side * 2 * u, h: height - (edge.top + edge.bottom) * u - signed };
  pen.save();
  WAYS[poster.layout](pen, poster, box, u, width, height);
  if (poster.credit) {
    const { ink, onAccent } = poster.palette;
    pen.letterSpacing = '0px';
    pen.font = `600 ${23 * u}px ${SANS}`; pen.fillStyle = mix(ON_ACCENT[poster.layout](poster) ? onAccent : ink, 0.82); pen.textBaseline = 'alphabetic';
    pen.textAlign = poster.layout === 'arch' || poster.layout === 'frame' ? 'center' : 'left';
    pen.fillText(poster.credit, poster.layout === 'arch' || poster.layout === 'frame' ? width / 2 : box.x, height - (edge.bottom + (poster.layout === 'frame' && poster.shape !== 'status' ? 14 : -20)) * u);
  }
  pen.restore();
}
