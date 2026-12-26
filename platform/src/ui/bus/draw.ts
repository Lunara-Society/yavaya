import { vector, type Line, type Network, type Point } from './network';

/** The map, as a drawing in metres with the lake on top (docs/BUS.md). It is drawn from the bus lines themselves: no map is asked from anybody. */
export type Frame = { origin: Point };
export type XY = readonly [x: number, y: number];
export type View = { x: number; y: number; w: number; h: number };
export function frameOf(network: Network): Frame {
  return { origin: [Math.max(...network.stops.map(({ at }) => at[0])), Math.min(...network.stops.map(({ at }) => at[1]))] };
}
export const place = ({ origin }: Frame, point: Point): XY => { const [north, east] = vector(origin, point); return [Math.round(east), Math.round(-north)]; };
/** Written with the difference to the one before: half of the letters. */
export function pathOf(frame: Frame, points: readonly Point[]): string {
  let [x, y] = [0, 0];
  return points.map((point, i) => { const [a, b] = place(frame, point); const said = i ? `${a - x} ${b - y}` : `M${a} ${b}l`; [x, y] = [a, b]; return said; }).join(' ').replace('l ', 'l');
}
/** All the lines, one way: the streets of the city, for a background. `every`: only a point each so many metres. */
export function streets(network: Network, frame: Frame, every = 0): string {
  const seen = new Set<string>();
  return network.lines.filter(({ ref }) => !seen.has(ref) && seen.add(ref)).map((line) => pathOf(frame, thin(line, every))).join('');
}
function thin({ path }: Line, every: number): Point[] {
  let last: Point | null = null;
  return path.filter((point, i) => { const stays = !last || i === path.length - 1 || Math.hypot(...vector(last, point)) >= every; if (stays) last = point; return stays; });
}
/** What has to be seen, with air around it and the shape of the drawing. `ratio`: how wide for each metre of height. */
export function viewOf(frame: Frame, points: readonly Point[], ratio: number, least = 420): View {
  const all = points.map((point) => place(frame, point));
  const [xs, ys] = [all.map(([x]) => x), all.map(([, y]) => y)];
  const [x, y, X, Y] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const w = Math.max((X - x) * 1.24, (Y - y) * 1.34 * ratio, least); const h = w / ratio;
  return { x: (x + X) / 2 - w / 2, y: (y + Y) / 2 - h / 2, w, h };
}
/** Where each name is written: beside its mark, or above or below it, on the map and on top of no other name. The first ones choose first, and one that fits nowhere is not written: the steps say it. In pixels of a telephone, from the mark. */
export type Named = { at: XY; text: string; pin: boolean };
export type Written = { x: number; y: number; anchor: 'start' | 'middle' | 'end' };
const [LETTER, HIGH, PIN, EDGE] = [7.3, 16, 29, 5];
export function names(view: View, wide: number, all: readonly Named[]): Array<Written | null> {
  const u = view.w / wide; const taken: Array<[number, number, number, number]> = [];
  // No name goes over a mark either.
  for (const { at: [x, y], pin } of all) taken.push([(x - view.x) / u - 7, (y - view.y) / u - (pin ? PIN : 7), (x - view.x) / u + 7, (y - view.y) / u + 7]);
  return all.map(({ at: [mx, my], text, pin }, own) => {
    // The stop is often called like the place: once is enough.
    if (all.findIndex((one) => one.text === text) !== own) return null;
    const [x, y, w] = [(mx - view.x) / u, (my - view.y) / u, text.length * LETTER];
    const ways: Written[] = [{ x: 13, y: pin ? -14 : 5, anchor: 'start' }, { x: -13, y: pin ? -14 : 5, anchor: 'end' }, { x: 0, y: pin ? -PIN - 7 : -13, anchor: 'middle' }, { x: 0, y: 23, anchor: 'middle' },
      // A little higher or lower, where another mark is nearly on top of this one.
      ...[pin ? -22 : -8, 18].flatMap((down): Written[] => [{ x: 17, y: down, anchor: 'start' }, { x: -17, y: down, anchor: 'end' }])];
    if (pin) ways.unshift(ways.splice(2, 1)[0]!);
    for (const way of ways) {
      const left = x + way.x - (way.anchor === 'start' ? 0 : way.anchor === 'end' ? w : w / 2); const top = y + way.y - HIGH + 4;
      const box: [number, number, number, number] = [left, top, left + w, top + HIGH];
      const free = taken.every(([a, b, c, d], i) => i === own || box[2] < a || box[0] > c || box[3] < b || box[1] > d);
      if (free && box[0] > EDGE && box[2] < wide - EDGE && box[1] > EDGE && box[3] < (view.h / u) - EDGE) { taken.push(box); return way; }
    }
    return null;
  });
}
/** The corner with nothing in it, for the arrows of the lake and "arriba". In pixels of a telephone. */
export type Corner = 'top-right' | 'top-left' | 'bottom-right';
const ROSE = [104, 78] as const;
export function emptyCorner(view: View, wide: number, points: readonly XY[]): Corner {
  const u = view.w / wide; const [W, H] = [view.w / u, view.h / u];
  const inside = (right: boolean, bottom: boolean) => points.filter(([mx, my]) => { const [x, y] = [(mx - view.x) / u, (my - view.y) / u]; return (right ? x > W - ROSE[0] : x < ROSE[0]) && (bottom ? y > H - ROSE[1] : y < ROSE[1]); }).length;
  const all: Array<[Corner, number]> = [['top-right', inside(true, false)], ['top-left', inside(false, false)], ['bottom-right', inside(true, true)]];
  return all.sort((a, b) => a[1] - b[1])[0]![0];
}
/** Black or white on a colour, whichever is read best (WCAG). Matches "#45b549". Tester: https://regex101.com/?flavor=javascript&flags=gi&regex=%5B0-9a-f%5D%7B2%7D */
export function inkOn(colour: string): '#fff' | '#14110c' {
  const [r, g, b] = (colour.match(/[0-9a-f]{2}/gi) ?? ['0', '0', '0']).map((pair) => { const v = parseInt(pair, 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.2 ? '#14110c' : '#fff';
}
