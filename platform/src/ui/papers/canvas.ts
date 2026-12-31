import { PAPERS, PAPER_SIZES, type PaperSize } from '@/config/papers';
import { clean, findPaper, isCard, sizeOf, straighten, turned, WHOLE, type Corners, type Dots, type Look } from './scan';

/** What the browser does with the photos (docs/roxi/PAPERS.md). Nothing here asks for an address: they never leave the telephone. */
/** A paper that they took: the photo as it is kept, a small one to look at, and what they decided. The corners go from 0 to 1. */
export type Page = { id: number; photo: Blob; width: number; height: number; shown: Dots; seen: string; corners: Corners; found: boolean; turns: number; look: Look; card: boolean };
export type Choices = Pick<Page, 'corners' | 'turns' | 'look' | 'card'>;

const canvasOf = (width: number, height: number): HTMLCanvasElement => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) });
const penOf = (canvas: HTMLCanvasElement) => canvas.getContext('2d', { willReadFrequently: true })!;
const jpegOf = (canvas: HTMLCanvasElement, squeeze: number): Promise<Blob> => new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('no picture'))), 'image/jpeg', squeeze));
/** Lets the telephone breathe: a button pressed meanwhile is heard. */
export const breathe = (): Promise<void> => new Promise((done) => setTimeout(done, 16));

function drawn(image: CanvasImageSource & { width: number; height: number }, most: number): HTMLCanvasElement {
  const k = Math.min(1, most / Math.max(image.width, image.height));
  const canvas = canvasOf(image.width * k, image.height * k);
  const pen = penOf(canvas);
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}
const dotsOf = (canvas: HTMLCanvasElement): Dots => ({ data: penOf(canvas).getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height });
export const inDots = (corners: Corners, width: number, height: number): Corners => corners.map(([x, y]) => [x * width, y * height] as const) as unknown as Corners;

let made = 0;
/** Opens a photo, finds its paper and leaves it ready to be looked at. The photo is drawn again, so the place and the hour that the camera wrote inside stay behind. */
export async function open(file: Blob): Promise<Page> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const kept = drawn(image, PAPERS.keep);
  image.close();
  const [shown, little] = [drawn(kept, PAPERS.show), drawn(kept, PAPERS.find)];
  await breathe();
  const paper = findPaper(dotsOf(little));
  const corners = paper ? (paper.map(([x, y]) => [x / little.width, y / little.height] as const) as unknown as Corners) : WHOLE(1, 1);
  const card = paper !== null && isCard(inDots(corners, kept.width, kept.height));
  made += 1;
  return { id: made, photo: await jpegOf(kept, 0.92), width: kept.width, height: kept.height, shown: dotsOf(shown), seen: shown.toDataURL('image/jpeg', 0.8), corners, found: paper !== null, turns: 0, look: card ? 'photo' : 'clean', card };
}

function finish(photo: Dots, { corners, turns, look }: Choices, most: number): HTMLCanvasElement {
  const inside = inDots(corners, photo.width, photo.height);
  const { width, height } = sizeOf(inside, most);
  let page = clean(straighten(photo, inside, width, height), look);
  for (let i = 0; i < turns % 4; i += 1) page = turned(page);
  const canvas = canvasOf(page.width, page.height);
  penOf(canvas).putImageData(new ImageData(page.data as Uint8ClampedArray<ArrayBuffer>, page.width, page.height), 0, 0);
  return canvas;
}
/** How it will be, small and at once. */
export const preview = (page: Page): HTMLCanvasElement => finish(page.shown, page, PAPERS.small);
/** How it goes into the PDF. */
export async function finished(page: Page, size: PaperSize): Promise<{ jpeg: Uint8Array; width: number; height: number; card: boolean }> {
  const { side, squeeze } = PAPER_SIZES[size];
  const image = await createImageBitmap(page.photo);
  const photo = dotsOf(drawn(image, PAPERS.keep));
  image.close();
  await breathe();
  const canvas = finish(photo, page, side);
  const jpeg = new Uint8Array(await (await jpegOf(canvas, squeeze)).arrayBuffer());
  return { jpeg, width: canvas.width, height: canvas.height, card: page.card };
}
