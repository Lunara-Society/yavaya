/* eslint-disable ts-patterns/no-magic-numbers -- the DAY table names each hour's light; colours are written once */
/**
 * Day and night (AX-D068): the room follows the phone's clock. Golden in the
 * morning, clear at midday, warm in the evening, and at night the light falls
 * low and cool while every window and street lamp in the worlds glows brighter.
 *
 * Pure (an hour in, a light out), so it is tested; world/scene.ts applies it to
 * the key light, the sky light and the glowing materials, and NexusStage dims
 * the studio walls with `room`.
 */
export type DayLight = {
  /** Key light colour, 0..1 per channel. */
  key: [number, number, number];
  /** Multipliers on the key light, the sky light and the studio walls. */
  keyMul: number;
  skyMul: number;
  room: number;
  /** How bright windows, lamps and screens glow (1 = as modelled). */
  glow: number;
};

type Anchor = { h: number; key: string; keyMul: number; skyMul: number; room: number; glow: number };

/** The light at a few hours of the day; between them it blends smoothly. */
export const DAY: readonly Anchor[] = [
  { h: 0, key: '#c9cdf2', keyMul: 0.55, skyMul: 0.6, room: 0.78, glow: 1.7 },
  { h: 5.5, key: '#d6c6f0', keyMul: 0.6, skyMul: 0.65, room: 0.8, glow: 1.5 },
  { h: 7.5, key: '#ffcc88', keyMul: 1.0, skyMul: 0.9, room: 0.95, glow: 1.0 },
  { h: 12, key: '#ffe6bf', keyMul: 1.05, skyMul: 1.05, room: 1.0, glow: 0.85 },
  { h: 17, key: '#ffd9a0', keyMul: 1.0, skyMul: 1.0, room: 1.0, glow: 0.95 },
  { h: 19.5, key: '#ffaa66', keyMul: 0.85, skyMul: 0.8, room: 0.9, glow: 1.35 },
  { h: 21.5, key: '#c9cdf2', keyMul: 0.55, skyMul: 0.6, room: 0.78, glow: 1.7 },
  { h: 24, key: '#c9cdf2', keyMul: 0.55, skyMul: 0.6, room: 0.78, glow: 1.7 },
];

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** The room's light at `hour` (0..24, local time; any number wraps). */
export function dayLight(hour: number): DayLight {
  const h = ((hour % 24) + 24) % 24;
  const i = Math.max(0, DAY.findIndex((a, j) => j < DAY.length - 1 && h >= a.h && h < DAY[j + 1].h));
  const a = DAY[i];
  const b = DAY[i + 1] ?? a;
  const raw = b.h > a.h ? (h - a.h) / (b.h - a.h) : 0;
  const k = raw * raw * (3 - 2 * raw);
  const ka = rgb(a.key);
  const kb = rgb(b.key);
  return {
    key: [mix(ka[0], kb[0], k), mix(ka[1], kb[1], k), mix(ka[2], kb[2], k)],
    keyMul: mix(a.keyMul, b.keyMul, k),
    skyMul: mix(a.skyMul, b.skyMul, k),
    room: mix(a.room, b.room, k),
    glow: mix(a.glow, b.glow, k),
  };
}

/** The phone's local hour, with minutes, e.g. 19.5 for half past seven in the evening. */
export function hourNow(now: Date = new Date()): number {
  return now.getHours() + now.getMinutes() / 60;
}
