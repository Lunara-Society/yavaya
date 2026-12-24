import type { Sheet } from '@/server/domains/roxi/letters/write';

/**
 * Draws a paper. The same drawing is what people see while they write and
 * what goes into the PDF, so what they send is what they saw.
 *
 * Measures are those of a letter-size sheet at 200 dots an inch.
 */
export const PAGE = { width: 1700, height: 2200 } as const;
const LEFT = 190;
const RIGHT = PAGE.width - 190;
const TOP = 210;
const FOOT = PAGE.height - 180;
const WIDE = RIGHT - LEFT;
const INK = '#16130d';
const SOFT = '#5d564a';
const RULE = '#b9b09d';
const GOLD = '#8a6a12';
const BODY = 43;
const LEAD = 66;
const BETWEEN = 34;
const BLANK_WIDE = 330;

export type Fonts = { serif: string; sans: string };
/** A signature: strokes of points, from 0 to 1 across the pad, and how much taller than wide the pad was. */
export type Point = { x: number; y: number };
export type Signature = { strokes: Point[][]; tall: number };

type Op =
  | { do: 'text'; x: number; y: number; font: string; color: string; words: string; align?: CanvasTextAlign }
  | { do: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; width: number }
  | { do: 'box'; x: number; y: number; w: number; h: number; color: string; width: number }
  | { do: 'sign'; x: number; y: number; w: number; h: number; of: number };
export type Page = Op[];

/** Matches a run of underscores, which is a blank to fill in by hand; rejects a single one. Tester: https://regex101.com/?flavor=javascript&regex=_%7B6%2C%7D */
const TO_FILL = /_{6,}/;

/** `tied`: written against the one before, as the comma in "**Ana**,", and never parted from it. */
type Word = { words: string; strong: boolean; wide: number; blank: boolean; tied: boolean };

/** Lays a paper out on as many sheets as it needs. */
export function layOut(ctx: CanvasRenderingContext2D, sheet: Sheet, fonts: Fonts, pageOf: (n: number, of: number) => string): Page[] {
  const pages: Page[] = [[]];
  let y = TOP;
  const at = () => pages[pages.length - 1]!;
  const room = (tall: number) => { if (y + tall > FOOT) { pages.push([]); y = TOP; } };
  const font = (size: number, weight = 400, family: keyof Fonts = 'sans') => `${weight} ${size}px ${fonts[family]}`;
  const measure = (words: string, set: string) => { ctx.font = set; return ctx.measureText(words).width; };

  /** Breaks a paragraph into lines, keeping what is between ** strong. */
  const lines = (text: string, size: number, wide: number, weight = 400, family: keyof Fonts = 'sans'): Word[][] => {
    const all: Word[] = [];
    text.split('**').forEach((part, i, parts) => {
      const strong = i % 2 === 1;
      const against = i > 0 && !/^\s/.test(part) && !/\s$/.test(parts[i - 1]!) && parts[i - 1] !== '';
      part.split(/\s+/).filter(Boolean).forEach((words, j) => {
        const blank = TO_FILL.test(words);
        all.push({ words, strong, blank, tied: j === 0 && against, wide: blank ? BLANK_WIDE + measure(words.replace(TO_FILL, ''), font(size, weight, family)) : measure(words, font(size, strong ? 700 : weight, family)) });
      });
    });
    const space = measure(' ', font(size, weight, family));
    const out: Word[][] = [];
    let line: Word[] = [];
    let used = 0;
    all.forEach((word) => {
      const tied = word.tied && line.length > 0;
      const more = (line.length && !tied ? space : 0) + word.wide;
      if (line.length && used + more > wide && !tied) { out.push(line); line = [word]; used = word.wide; }
      else { line.push(word); used += more; }
    });
    if (line.length) out.push(line);
    return out;
  };
  const width = (line: Word[], space: number) => line.reduce((sum, word, i) => sum + word.wide + (i && !word.tied ? space : 0), 0);

  const paragraph = (text: string, { size = BODY, lead = LEAD, x = LEFT, wide = WIDE, color = INK, weight = 400, family = 'sans' as keyof Fonts, align = 'left' as 'left' | 'center' | 'right' } = {}) => {
    const space = measure(' ', font(size, weight, family));
    lines(text, size, wide, weight, family).forEach((line) => {
      room(lead);
      let from = align === 'left' ? x : align === 'right' ? x + wide - width(line, space) : x + (wide - width(line, space)) / 2;
      line.forEach((word, i) => {
        if (i && !word.tied) from += space;
        if (word.blank) {
          const rest = word.words.split(TO_FILL);
          if (rest[0]) at().push({ do: 'text', x: from, y: y + size, font: font(size, weight, family), color, words: rest[0] });
          const start = from + (rest[0] ? measure(rest[0], font(size, weight, family)) : 0);
          at().push({ do: 'line', x1: start, y1: y + size + 6, x2: start + BLANK_WIDE, y2: y + size + 6, color: SOFT, width: 2 });
          if (rest[1]) at().push({ do: 'text', x: start + BLANK_WIDE, y: y + size, font: font(size, weight, family), color, words: rest[1] });
        } else at().push({ do: 'text', x: from, y: y + size, font: font(size, word.strong ? 700 : weight, family), color, words: word.words });
        from += word.wide;
      });
      y += lead;
    });
  };

  if (sheet.centred) return [invite(sheet, paragraph, at, (to) => { y = to; }, () => y)];

  // Heading: the name of the paper and, across from it, the amount.
  if (sheet.title) {
    const filled = sheet.stamp && !TO_FILL.test(sheet.stamp) ? sheet.stamp : undefined;
    const stampWide = filled ? measure(filled, font(64, 600, 'serif')) + 72 : 0;
    if (filled) {
      at().push({ do: 'box', x: RIGHT - stampWide, y: y - 14, w: stampWide, h: 116, color: GOLD, width: 4 });
      at().push({ do: 'text', x: RIGHT - 36, y: y + 66, font: font(64, 600, 'serif'), color: INK, words: filled, align: 'right' });
    }
    paragraph(sheet.title, { size: 88, lead: 104, wide: WIDE - stampWide - 40, weight: 600, family: 'serif' });
    y += 14;
    paragraph(sheet.dateline, { size: 36, lead: 54, color: SOFT });
    y += 16;
    at().push({ do: 'line', x1: LEFT, y1: y, x2: RIGHT, y2: y, color: RULE, width: 2 });
    y += 54;
  } else {
    paragraph(sheet.dateline, { align: 'right' });
    y += 80;
  }
  sheet.to.forEach((line) => paragraph(line));
  if (sheet.to.length) y += BETWEEN;
  sheet.body.forEach((text) => { paragraph(text); y += BETWEEN; });

  if (sheet.table) {
    const { shape, head, rows, total } = sheet.table;
    const parts = shape === 'plan' ? [0.08, 0.34, 0.24, 0.34] : [0.46, 0.14, 0.2, 0.2];
    const edges = parts.map((_, i) => LEFT + WIDE * parts.slice(0, i).reduce((sum, part) => sum + part, 0));
    const right = (i: number) => (shape === 'items' ? i > 0 : i === 2);
    const cell = (words: string, i: number, top: number, set: string, color: string) => {
      const wide = WIDE * parts[i]!;
      at().push({ do: 'text', x: right(i) ? edges[i]! + wide - 16 : edges[i]! + (i ? 16 : 0), y: top, font: set, color, words, align: right(i) ? 'right' : 'left' });
    };
    y += 6;
    room(140);
    head.forEach((words, i) => cell(words, i, y + 32, font(30, 700), SOFT));
    y += 50;
    at().push({ do: 'line', x1: LEFT, y1: y, x2: RIGHT, y2: y, color: INK, width: 3 });
    rows.forEach((row) => {
      const first = shape === 'items' ? lines(row[0]!, 36, WIDE * parts[0]! - 20) : [];
      const tall = Math.max(1, first.length) * 48 + 30;
      room(tall);
      first.forEach((line, i) => cell(line.map(({ words }) => words).join(' '), 0, y + 50 + i * 48, font(36), INK));
      row.forEach((words, i) => { if (words && !(shape === 'items' && i === 0) && !TO_FILL.test(words)) cell(words, i, y + 50, font(36), INK); });
      y += tall;
      at().push({ do: 'line', x1: LEFT, y1: y, x2: RIGHT, y2: y, color: RULE, width: 2 });
    });
    if (total) { y += 14; paragraph(total, { size: 44, lead: 66, weight: 700, align: 'right' }); }
    y += BETWEEN;
  }
  sheet.after.forEach((text) => { paragraph(text); y += BETWEEN * 0.6; });
  if (sheet.close) { y += 10; paragraph(sheet.close); }

  // Signatures, two across, never parted from their line.
  const across = sheet.signs.length > 1 ? 2 : 1;
  const column = across === 2 ? (WIDE - 110) / 2 : WIDE * 0.52;
  const under = Math.max(...sheet.signs.map((sign) => sign.under.length));
  room(260 + under * 56);
  const top = y;
  sheet.signs.forEach((sign, i) => {
    const x = LEFT + (i % 2) * (column + 110);
    at().push({ do: 'sign', x, y: top + 20, w: column, h: 170, of: i });
    at().push({ do: 'line', x1: x, y1: top + 196, x2: x + column, y2: top + 196, color: INK, width: 2 });
    y = top + 206;
    paragraph(sign.name, { x, wide: column, size: 36, lead: 50, weight: 700 });
    // On a narrow line a blank takes what is left, and not its usual length.
    sign.under.forEach((words) => {
      const label = words.replace(TO_FILL, '').trim();
      at().push({ do: 'text', x, y: y + 34, font: font(32), color: SOFT, words: label });
      if (TO_FILL.test(words)) at().push({ do: 'line', x1: x + measure(label, font(32)) + 14, y1: y + 40, x2: x + column, y2: y + 40, color: RULE, width: 2 });
      y += 56;
    });
  });
  if (pages.length > 1) pages.forEach((page, i) => page.push({ do: 'text', x: PAGE.width / 2, y: PAGE.height - 90, font: font(28), color: SOFT, words: pageOf(i + 1, pages.length), align: 'center' }));
  return pages;
}

/** An invitation is no office paper: a frame, and everything down the middle. */
function invite(sheet: Sheet, paragraph: (text: string, how: { size?: number; lead?: number; x?: number; wide?: number; weight?: number; family?: 'serif' | 'sans'; align?: 'center'; color?: string }) => void, at: () => Page, go: (y: number) => void, y: () => number): Page {
  at().push({ do: 'box', x: 90, y: 90, w: PAGE.width - 180, h: PAGE.height - 180, color: GOLD, width: 5 });
  at().push({ do: 'box', x: 116, y: 116, w: PAGE.width - 232, h: PAGE.height - 232, color: GOLD, width: 2 });
  const middle = { x: 250, wide: PAGE.width - 500, align: 'center' as const };
  go(520);
  paragraph(sheet.signs[0]?.name ?? '', { ...middle, size: 58, lead: 84, weight: 600, family: 'serif' });
  go(y() + 40);
  paragraph(sheet.title, { ...middle, size: 150, lead: 166, weight: 600, family: 'serif', color: GOLD });
  go(y() + 34);
  sheet.body.forEach((text, i) => {
    paragraph(text, { ...middle, size: i === 0 ? 68 : 52, lead: i === 0 ? 92 : 76, family: i === 0 ? 'serif' : 'sans', weight: i === 0 ? 500 : 400 });
    go(y() + (i === 0 ? 90 : 30));
  });
  return at();
}

/** A signature in its box, sitting on the line, with a stroke that thins where the finger ran. */
function drawInk(ctx: CanvasRenderingContext2D, { strokes, tall }: Signature, box: { x: number; y: number; w: number; h: number }): void {
  const points = strokes.flat();
  if (points.length === 0) return;
  const [left, right] = [Math.min(...points.map(({ x }) => x)), Math.max(...points.map(({ x }) => x))];
  const [top, bottom] = [Math.min(...points.map(({ y }) => y)), Math.max(...points.map(({ y }) => y))];
  const scale = Math.min((box.w * 0.9) / Math.max(0.02, right - left), box.h / Math.max(0.02, (bottom - top) * tall), box.w * 1.1);
  const place = ({ x, y }: Point) => [box.x + 14 + (x - left) * scale, box.y + box.h - (bottom - y) * tall * scale] as const;
  ctx.strokeStyle = '#152a5c';
  ctx.fillStyle = '#152a5c';
  ctx.lineCap = 'round';
  strokes.forEach((stroke) => {
    if (stroke.length === 1) { const [x, y] = place(stroke[0]!); ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill(); return; }
    let thick = 6;
    for (let i = 1; i < stroke.length; i += 1) {
      const [x0, y0] = place(stroke[i - 1]!);
      const [x1, y1] = place(stroke[i]!);
      const ran = Math.hypot(x1 - x0, y1 - y0);
      thick += (Math.max(3, Math.min(8, 9 - ran * 0.16)) - thick) * 0.35;
      const [xm, ym] = i > 1 ? place({ x: (stroke[i - 2]!.x + stroke[i - 1]!.x) / 2, y: (stroke[i - 2]!.y + stroke[i - 1]!.y) / 2 }) : [x0, y0];
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.moveTo(xm, ym);
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      if (i === stroke.length - 1) ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  });
}

/** One sheet, at whatever size the canvas is. */
export function paint(ctx: CanvasRenderingContext2D, page: Page, signatures: ReadonlyArray<Signature | undefined>, scale: number): void {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PAGE.width, PAGE.height);
  ctx.textBaseline = 'alphabetic';
  page.forEach((op) => {
    if (op.do === 'text') { ctx.font = op.font; ctx.fillStyle = op.color; ctx.textAlign = op.align ?? 'left'; ctx.fillText(op.words, op.x, op.y); return; }
    if (op.do === 'line') { ctx.strokeStyle = op.color; ctx.lineWidth = op.width; ctx.beginPath(); ctx.moveTo(op.x1, op.y1); ctx.lineTo(op.x2, op.y2); ctx.stroke(); return; }
    if (op.do === 'box') { ctx.strokeStyle = op.color; ctx.lineWidth = op.width; ctx.strokeRect(op.x, op.y, op.w, op.h); return; }
    const signature = signatures[op.of];
    if (signature) drawInk(ctx, signature, op);
  });
}
