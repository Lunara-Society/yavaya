import { useCallback } from 'react';
import { dateOf } from '../animals/petFacts';
import { forget, remind } from '../alerts/local';
import { useLocal } from '../local/store';
import { MOTO as W } from '../words/moto';
import { tellDays, type Fill, type Ride } from './motoFacts';

/** The motorcycles of the house. They are written down on this phone and nowhere else. */
export type Paint = keyof typeof W.paints;
export type Bike = Ride & {
  id: string;
  name: string;
  paint: Paint;
  tell: boolean;
  fills: readonly Fill[];
  /** The last day it was looked at before riding. */
  walked: string | null;
};
export type Garage = { bikes: readonly Bike[]; shown: string | null };

/** Each paint as the 3D scene takes it (light, without the screen's curve) and as a chip of it looks on the screen. */
export const PAINTS: Record<Paint, { light: readonly [number, number, number]; chip: readonly [string, string, string] }> = {
  red: { light: [0.3, 0.012, 0.014], chip: ['#E8716A', '#A31E22', '#4B0B0E'] },
  black: { light: [0.012, 0.013, 0.016], chip: ['#6C727E', '#1B1E25', '#07080B'] },
  blue: { light: [0.012, 0.05, 0.19], chip: ['#7FA6E8', '#1F4B9C', '#0B1E44'] },
  white: { light: [0.62, 0.62, 0.6], chip: ['#FFFFFF', '#D9DADA', '#8E9196'] },
  yellow: { light: [0.66, 0.33, 0.012], chip: ['#FCE08A', '#D79B18', '#6E4B06'] },
  orange: { light: [0.55, 0.1, 0.006], chip: ['#FFB27A', '#D25A12', '#662706'] },
  green: { light: [0.01, 0.1, 0.035], chip: ['#7CCB98', '#1D7040', '#0A2E1A'] },
  grey: { light: [0.13, 0.137, 0.15], chip: ['#C3C8D1', '#6F7682', '#2D323B'] },
};
export const paintsOf = Object.keys(PAINTS) as Paint[];

const NONE: Garage = { bikes: [], shown: null };
const TELL_HOUR = 8;
export const nameOf = (bike: Pick<Bike, 'name' | 'model'>): string => bike.name || (bike.model === 'other' ? W.mine : W.models[bike.model]);

const prefix = (id: string) => `moto-${id}-`;
/** Sets the phone's reminders again from what is written down now; without wanting them, there are none. */
export async function setReminders(bike: Bike, today: string): Promise<void> {
  await forget(prefix(bike.id));
  if (!bike.tell) return;
  await Promise.all(tellDays(bike, today).map(async ({ day, parts }) => {
    const at = dateOf(day);
    at.setHours(TELL_HOUR, 0, 0, 0);
    await remind({ id: `${prefix(bike.id)}${day}`, channel: 'reminders', title: W.alertTitle(nameOf(bike), parts), body: W.alertBody, path: `/app/movilidad/moto?with=${parts[0]}`, when: { kind: 'once', at } });
  }));
}
export const forgetBike = (bike: Bike): Promise<void> => forget(prefix(bike.id));

export function useBike() {
  const [garage, setGarage] = useLocal<Garage>('motos', NONE);
  const bike = garage.bikes.find(({ id }) => id === garage.shown) ?? garage.bikes[0] ?? null;
  const save = useCallback((next: Bike) => {
    setGarage((before) => ({ shown: next.id, bikes: before.bikes.some(({ id }) => id === next.id) ? before.bikes.map((one) => (one.id === next.id ? next : one)) : [...before.bikes, next] }));
  }, [setGarage]);
  return { garage, setGarage, bike, save };
}
