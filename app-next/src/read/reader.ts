import { requireOptionalNativeModule } from 'expo';
import { File } from 'expo-file-system';
import { failed } from '../alerts/health';
import type { Page } from './readFacts';

/** The part of the phone that finds the letters on a paper (modules/reader). An app installed before it existed does not have it. */
type Native = {
  read: (photo: string) => Promise<Page>;
  knows: (language: string) => Promise<boolean>;
  translate: (texts: string[], language: string) => Promise<string[]>;
};
const native = requireOptionalNativeModule<Native>('Reader');

export const canRead = (): boolean => native !== null;

export async function readPaper(photo: string): Promise<Page | null> {
  try {
    return (await native?.read(photo)) ?? null;
  } catch (error) {
    failed(error, 'read');
    return null;
  }
}

/** Whether it can go into Spanish without bringing a dictionary first. */
export async function hasDictionary(language: string): Promise<boolean> {
  try { return (await native?.knows(language)) ?? false; } catch { return false; }
}

/** Null when the dictionary could not be brought: almost always, because there is no signal. */
export async function toSpanish(texts: string[], language: string): Promise<string[] | null> {
  try { return (await native?.translate(texts, language)) ?? null; } catch { return null; }
}

/** The app's own scratch folder: the camera, the gallery's picker and the reader leave their copies there. */
const OURS = '/cache/';
/** A photo of somebody's papers does not stay behind. What is in their gallery is never touched. */
export function dropPaper(...photos: readonly string[]): void {
  photos.filter((photo) => photo.includes(OURS)).forEach((photo) => { try { new File(photo).delete(); } catch { /* It is already gone. */ } });
}
