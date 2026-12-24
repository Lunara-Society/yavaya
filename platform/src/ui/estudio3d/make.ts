import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeAudio, getFirstEncodableVideoCodec } from 'mediabunny';
import { FPS } from '@/config/studio-3d';
import type { Captions } from './captions';
import type { Lens } from './lens';

/**
 * Films a set and writes the video file, on the member's own telephone. A
 * picture may take a second to be made; in the video it lasts what it has to.
 */
export type Made = { file: Blob; name: string; /** The sound is in a format that some programs do not read. */ oddSound: boolean };
type Job = { lens: Lens; canvas: HTMLCanvasElement; captions: Captions; width: number; height: number; seconds: number; exposures: number; sound: AudioBuffer | null; signal: AbortSignal; onPicture: (done: number, all: number) => void };

/** How long the shutter is open, as a part of the time between two pictures. */
const SHUTTER = 0.5;
export class CannotFilm extends Error {}

/** One picture, with all its exposures. */
export async function picture(lens: Lens, t: number, exposures: number, still = false): Promise<void> {
  lens.open();
  for (let i = 0; i < exposures; i += 1) {
    lens.expose(still ? t : t + (i / exposures) * (SHUTTER / FPS), i);
    // Asked for a few at a time: a telephone that is given everything at once stops answering.
    if (i % 4 === 3) await lens.drawn();
  }
}

export async function filmIt({ lens, canvas, captions, width, height, seconds, exposures, sound, signal, onPicture }: Job): Promise<Made> {
  const quality = new Quality({ bitrate: Math.round(width * height * FPS * 0.17) });
  const codec = await getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width, height, quality }).catch(() => null);
  if (!codec) throw new CannotFilm();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const pictures = new CanvasSource(canvas, { codec, quality, keyFrameInterval: 1 });
  output.addVideoTrack(pictures, { frameRate: FPS });
  const aac = sound ? await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: sound.sampleRate }) : false;
  const heard = sound ? new AudioBufferSource({ codec: aac ? 'aac' : 'opus', quality: new Quality({ bitrate: 160_000 }) }) : null;
  if (heard) output.addAudioTrack(heard);
  lens.resize(width, height);
  const all = Math.round(seconds * FPS);
  try {
    await output.start();
    if (heard && sound) {
      await heard.add(sound);
      heard.close();
    }
    for (let n = 0; n < all; n += 1) {
      if (signal.aborted) throw new DOMException('stopped', 'AbortError');
      const t = n / FPS;
      await picture(lens, t, exposures);
      const words = captions.draw(t, width, height);
      if (words) lens.write(words);
      lens.develop(n);
      await lens.drawn();
      await pictures.add(t, 1 / FPS);
      onPicture(n + 1, all);
    }
    await output.finalize();
  } catch (error) {
    if (output.state !== 'finalized') await output.cancel().catch(() => undefined);
    throw error;
  }
  return { file: new Blob([output.target.buffer!], { type: 'video/mp4' }), name: 'yavaya-estudio.mp4', oddSound: Boolean(heard) && !aac };
}

/** One picture, as fine as it can be, to post or to print. */
export async function photograph({ lens, canvas, captions, width, height, at, exposures, signal, onPicture }: Omit<Job, 'seconds' | 'sound'> & { at: number }): Promise<Made> {
  lens.resize(width, height);
  lens.open();
  for (let i = 0; i < exposures; i += 1) {
    if (signal.aborted) throw new DOMException('stopped', 'AbortError');
    lens.expose(at, i);
    // The photo is seen coming up, as in a tray of developer, and not as a black square until the end.
    if (i % 4 === 0) lens.develop(1);
    await lens.drawn();
    onPicture(i + 1, exposures);
  }
  const words = captions.draw(at, width, height);
  if (words) lens.write(words);
  lens.develop(1);
  await lens.drawn();
  const file = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.95));
  if (!file) throw new CannotFilm();
  return { file, name: 'yavaya-estudio.jpg', oddSound: false };
}
