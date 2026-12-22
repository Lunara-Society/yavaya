import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { failed } from '../alerts/health';

/**
 * A listing's photo made small enough to hang in a 3D stall: it is brought once, shrunk, and kept in the
 * phone's own cache, so walking the street again costs no data.
 */
export type Hanging = { localUri: string; ratio: number };
const WIDE = 512;
const QUALITY = 0.8;
/** Everything a file's name cannot carry safely. Matches ":" and "/" in "https://x/y"; leaves "a1-b". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5EA-Za-z0-9-%5D */
const UNSAFE = /[^A-Za-z0-9-]/g;
const known = new Map<string, Promise<Hanging | null>>();

async function bring(uri: string): Promise<Hanging | null> {
  try {
    const place = new File(Paths.cache, `calle-${uri.replace(UNSAFE, '').slice(-60)}.img`);
    const whole = place.exists ? place : await File.downloadFileAsync(uri, place);
    const context = ImageManipulator.manipulate(whole.uri);
    context.resize({ width: WIDE });
    const drawn = await context.renderAsync();
    const saved = await drawn.saveAsync({ compress: QUALITY, format: SaveFormat.JPEG });
    return { localUri: saved.uri, ratio: saved.width / saved.height };
  } catch (error) {
    failed(error, 'street-photo');
    known.delete(uri);
    return null;
  }
}

export function hangingOf(uri: string): Promise<Hanging | null> {
  const asked = known.get(uri) ?? bring(uri);
  known.set(uri, asked);
  return asked;
}
