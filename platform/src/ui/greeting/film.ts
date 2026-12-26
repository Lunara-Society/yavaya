import { writeFilm, type Made } from '@/ui/estudio3d/make';
import { HEIGHT, WIDTH } from './scene';
import { letters, sceneOf, type Shown } from './screen';
import { lengthFor, soundOf } from './tune';

/** Drawn flat, it needs half the bits of a film: about 3 MB, which is what costs somebody money to receive. */
const DENSE = 0.05;
/** A telephone that is not let breathe does not answer to "Dejarlo". */
const BREATH = 6;

/** The greeting as a video file, written by their telephone (docs/roxi/GREETING.md). Nothing of it goes anywhere. */
export async function film(shown: Shown, signal: AbortSignal, onPicture: (done: number, all: number) => void): Promise<Made> {
  await letters();
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH; canvas.height = HEIGHT;
  const pen = canvas.getContext('2d', { alpha: false })!;
  const [scene, sound] = [sceneOf(shown, 1), await soundOf(shown.occasion, shown.voice)];
  return writeFilm({
    canvas, width: WIDTH, height: HEIGHT, seconds: lengthFor(shown.voice), dense: DENSE, whatsapp: true, sound, signal, name: 'yavaya.mp4', onPicture,
    draw: async (t, n) => { scene.draw(pen, t); if (n % BREATH === 0) await new Promise((done) => setTimeout(done, 0)); },
  });
}
