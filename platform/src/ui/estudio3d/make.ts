import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeAudio, canEncodeVideo, getFirstEncodableVideoCodec, type VideoCodec } from 'mediabunny';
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
export class CannotFilm extends Error { override name = 'CannotFilm'; }

/** One picture, with all its exposures. */
export async function picture(lens: Lens, t: number, exposures: number, still = false): Promise<void> {
  lens.open();
  for (let i = 0; i < exposures; i += 1) {
    lens.expose(still ? t : t + (i / exposures) * (SHUTTER / FPS), i);
    // Asked for a few at a time: a telephone that is given everything at once stops answering.
    if (i % 4 === 3) await lens.drawn();
  }
}

type Film = { canvas: HTMLCanvasElement; width: number; height: number; seconds: number; /** Bits for each point: what is drawn flat needs fewer than what is filmed. */ dense?: number; sound: AudioBuffer | null; signal: AbortSignal; name: string; /** Only as WhatsApp takes it, or not at all. */ whatsapp?: true; /** Leaves the picture of this moment on the canvas. */ draw: (t: number, n: number) => Promise<void> | void; onPicture: (done: number, all: number) => void };

/**
 * What WhatsApp plays on every telephone, by its own documents (read on 26 December 2026): H.264 in its Baseline or Main
 * profile, with AAC. With anything else the message is sent, and whoever receives it sees nothing. The simplest goes first.
 */
const PLAIN = ['avc1.42e01f', 'avc1.42001f', 'avc1.4d001f'] as const;
async function plainest(width: number, height: number, quality: Quality): Promise<string | null> {
  for (const fullCodecString of PLAIN) if (await canEncodeVideo('avc', { width, height, quality, fullCodecString }).catch(() => false)) return fullCodecString;
  return null;
}
/** A browser that cannot write AAC (Firefox, and Chrome on Linux) is brought an encoder, once and only then: it weighs 1 MB. */
async function canWriteAac(sound: AudioBuffer): Promise<boolean> {
  const can = () => canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: sound.sampleRate }).catch(() => false);
  if (await can()) return true;
  const brought = await import('@mediabunny/aac-encoder').catch(() => null);
  brought?.registerAacEncoder();
  return can();
}

/** Writes a video, picture by picture, whatever draws them. */
export async function writeFilm({ canvas, width, height, seconds, dense = 0.17, sound, signal, name, whatsapp, draw, onPicture }: Film): Promise<Made> {
  const quality = new Quality({ bitrate: Math.round(width * height * FPS * dense) });
  const plain = whatsapp ? await plainest(width, height, quality) : null;
  const codec: VideoCodec | null = whatsapp ? (plain ? 'avc' : null) : await getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width, height, quality }).catch(() => null);
  if (!codec) throw new CannotFilm();
  if (whatsapp && sound && !(await canWriteAac(sound))) throw new CannotFilm();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const pictures = new CanvasSource(canvas, { codec, quality, keyFrameInterval: whatsapp ? 2 : 1, ...(plain ? { fullCodecString: plain } : {}) });
  output.addVideoTrack(pictures, { frameRate: FPS });
  const aac = sound ? await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: sound.sampleRate }) : false;
  const heard = sound ? new AudioBufferSource({ codec: aac ? 'aac' : 'opus', quality: new Quality({ bitrate: 160_000 }) }) : null;
  if (heard) output.addAudioTrack(heard);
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
      await draw(t, n);
      await pictures.add(t, 1 / FPS);
      onPicture(n + 1, all);
    }
    await output.finalize();
  } catch (error) {
    if (output.state !== 'finalized') await output.cancel().catch(() => undefined);
    throw error;
  }
  return { file: new Blob([output.target.buffer!], { type: 'video/mp4' }), name, oddSound: Boolean(heard) && !aac };
}

export function filmIt({ lens, canvas, captions, width, height, seconds, exposures, sound, signal, onPicture }: Job): Promise<Made> {
  lens.resize(width, height);
  return writeFilm({ canvas, width, height, seconds, sound, signal, name: 'yavaya-estudio.mp4', onPicture, draw: async (t, n) => {
    await picture(lens, t, exposures);
    const words = captions.draw(t, width, height);
    if (words) lens.write(words);
    lens.develop(n);
    await lens.drawn();
  } });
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
