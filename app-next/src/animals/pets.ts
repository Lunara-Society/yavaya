import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useCallback } from 'react';
import { Image } from 'react-native';
import { failed } from '../alerts/health';
import { forget, remind } from '../alerts/local';
import { useLocal } from '../local/store';
import { PET as W } from '../words/pets';
import { dateOf, planOf, tellOn, type Health } from './petFacts';

/** The pets of the house. They are written down on this phone and nowhere else. */
export type Animal = Health & {
  id: string;
  name: string;
  looks: string;
  phone: string;
  /** The picture as it was taken, for the poster, and its middle in a small square, for the medal. */
  photo: string | null;
  face: string | null;
  tell: boolean;
};
export type House = { animals: Animal[]; shown: string | null; country: string | null };

const NONE: House = { animals: [], shown: null, country: null };
const FACE = 640;
const QUALITY = 0.86;
const TELL_HOUR = 9;

export const usePets = () => useLocal<House>('mascotas', NONE);

/** A photo the phone will not clear away: Android empties the folder where the camera leaves them. */
export async function keepPhoto(uri: string, id: string): Promise<Pick<Animal, 'photo' | 'face'> | null> {
  try {
    const { width, height } = await Image.getSize(uri);
    const side = Math.min(width, height);
    const middle = ImageManipulator.manipulate(uri).crop({ originX: (width - side) / 2, originY: (height - side) / 2, width: side, height: side }).resize({ width: FACE, height: FACE });
    const small = await (await middle.renderAsync()).saveAsync({ compress: QUALITY, format: SaveFormat.JPEG });
    const kept = (from: string, what: string) => { const to = new File(Paths.document, `mascota-${id}-${what}-${Date.now()}.jpg`); new File(from).copySync(to); return to.uri; };
    return { photo: kept(uri, 'foto'), face: kept(small.uri, 'cara') };
  } catch (error) {
    failed(error, 'pet-photo');
    return null;
  }
}

export function dropPhoto(animal: Pick<Animal, 'photo' | 'face'>): void {
  [animal.photo, animal.face].forEach((uri) => {
    try { const file = uri ? new File(uri) : null; if (file?.exists) file.delete(); } catch (error) { failed(error, 'pet-photo-drop'); }
  });
}

const prefix = (id: string) => `mascota-${id}-`;
/** Sets the phone's reminders again from what is written down now; without wanting them, there are none. */
export async function setReminders(animal: Animal, today: string): Promise<void> {
  await forget(prefix(animal.id));
  if (!animal.tell) return;
  const now = new Date();
  await Promise.all(planOf(animal, today).map(async (step) => {
    const day = tellOn(step, today);
    if (!day) return;
    const at = dateOf(day);
    at.setHours(TELL_HOUR, 0, 0, 0);
    const body = step.what === 'worms' ? W.alertWorms : W.alertVaccine(dateOf(step.from), now);
    await remind({ id: `${prefix(animal.id)}${step.what}`, channel: 'reminders', title: W.alertTitle(animal.name, W.shots[animal.species][step.what]), body, path: '/app/animales/pet', when: { kind: 'once', at } });
  }));
}

/** Everything about one animal leaves the phone: what was written, its photos and its reminders. */
export async function forgetAnimal(animal: Animal): Promise<void> {
  dropPhoto(animal);
  await forget(prefix(animal.id));
}

export function useAnimal() {
  const [house, setHouse] = usePets();
  const animal = house.animals.find(({ id }) => id === house.shown) ?? house.animals[0] ?? null;
  const save = useCallback((next: Animal) => {
    setHouse((before) => ({ ...before, shown: next.id, animals: before.animals.some(({ id }) => id === next.id) ? before.animals.map((one) => (one.id === next.id ? next : one)) : [...before.animals, next] }));
  }, [setHouse]);
  return { house, setHouse, animal, save };
}
