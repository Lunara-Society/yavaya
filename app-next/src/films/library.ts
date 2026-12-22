import { Directory, File, Paths } from 'expo-file-system';
import * as Network from 'expo-network';
import type { VideoSource } from 'expo-video';
import { AppState } from 'react-native';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { failed } from '../alerts/health';
import { showcases } from '../market/showcase';
import LIST from './films.json';
import { toBring, toDrop, whole, type Film, type Films, type Kept } from './shelf';

/**
 * The districts' films. The app we send by hand carries them inside, and then nothing here does anything. The
 * store's app leaves them out (metro.config.js), so it weighs a quarter less for people who pay for every
 * megabyte: it brings them by itself later, only on Wi-Fi, and one that is opened before that plays as it arrives.
 */
const FILMS: Films = LIST;
const ROOT = '/app/films/';
const UNFINISHED = '.part';
/** Left alone on a phone that is nearly full. */
const ROOM_BYTES = 400 * 1024 * 1024;

const shelf = () => new Directory(Paths.document, 'peliculas');
const inside = (key: string): boolean => { const district = showcases.find((one) => one.key === key); return district !== undefined && typeof (district.movie() as unknown) === 'number'; };
const keptNow = (): Kept[] => { const place = shelf(); return place.exists ? place.list().flatMap((entry) => (entry instanceof File ? [{ name: entry.name, bytes: entry.size ?? 0 }] : [])) : []; };

/** What a district's film is played from: a number is inside the app, `file:` is on this phone, and the rest is an address of ours. */
export function filmOf({ key, movie }: { key: string; movie: () => unknown }): number | string {
  const own = movie();
  if (typeof own === 'number') return own;
  const film = FILMS[key];
  if (!film) return `${ROOT}${key}.mp4`;
  try { if (whole(film, keptNow())) return new File(shelf(), film.file).uri; } catch (error) { failed(error, 'films'); }
  return `${ROOT}${film.file}`;
}

/** The same, as the player takes it. What is watched as it arrives is kept, so it is only paid for once. */
export const playable = (film: number | string): VideoSource => (typeof film === 'number' ? film : { uri: film.startsWith('file:') ? film : SERVER_URL + film, useCaching: !film.startsWith('file:') });

async function onWifi(): Promise<boolean> {
  const { type, isConnected } = await Network.getNetworkStateAsync();
  return Boolean(isConnected) && type === Network.NetworkStateType.WIFI;
}

async function bring(film: Film): Promise<void> {
  const part = new File(shelf(), film.file + UNFINISHED);
  if (part.exists) part.delete();
  const arrived = await File.downloadFileAsync(`${SERVER_URL}${ROOT}${film.file}`, part);
  if (arrived.size !== film.bytes) { part.delete(); throw new Error(`film cut short: ${film.file}`); }
  part.rename(film.file);
}

let busy = false;

/** Brings what is missing, one at a time, for as long as the phone is on Wi-Fi with the app open. The next start goes on from there. */
export async function bringFilms(): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    toDrop(FILMS, inside, keptNow()).forEach((name) => new File(shelf(), name).delete());
    const missing = toBring(FILMS, inside, keptNow());
    if (missing.length && Paths.availableDiskSpace > ROOM_BYTES) {
      const place = shelf();
      if (!place.exists) place.create({ intermediates: true });
      await missing.reduce(async (before, film) => { await before; if (AppState.currentState === 'active' && (await onWifi())) await bring(film); }, Promise.resolve());
    }
  } catch (error) {
    failed(error, 'films');
  }
  busy = false;
}
