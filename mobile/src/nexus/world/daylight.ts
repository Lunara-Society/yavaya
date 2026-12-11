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

/**
 * The sky in the window behind Roxi (AX-D078): the studio's great arch opens onto the
 * volcanoes of home, under a sky that follows the phone's clock. Dawn is pink and gold,
 * day a soft blue, dusk deep orange, night dark blue with the volcanoes still outlined.
 * Only colour: no sun disc, no moon, no stars (the design standard bans glowing dots).
 */
export type Sky = {
  /** The colour high in the window, and down at the horizon. */
  top: [number, number, number];
  low: [number, number, number];
  /** The warm light along the horizon (dawn and dusk), and how strong it is. */
  glow: [number, number, number];
  glowAmt: number;
  /** How much light falls on the volcanoes' faces (0 at night: silhouettes). */
  land: number;
};

type SkyAnchor = { h: number; top: string; low: string; glow: string; glowAmt: number; land: number };

export const SKY: readonly SkyAnchor[] = [
  { h: 0, top: '#05080f', low: '#1b2c52', glow: '#2a3c66', glowAmt: 0.4, land: 0.05 },
  { h: 5, top: '#070b1a', low: '#33304e', glow: '#8a4c58', glowAmt: 0.5, land: 0.12 },
  { h: 6.3, top: '#1a3160', low: '#e59a74', glow: '#ffb276', glowAmt: 0.9, land: 0.45 },
  { h: 8.5, top: '#2c64ab', low: '#a9cbe6', glow: '#ffe2b4', glowAmt: 0.35, land: 0.8 },
  { h: 12, top: '#2865b5', low: '#b4d3ee', glow: '#fff1d2', glowAmt: 0.25, land: 1 },
  { h: 16.5, top: '#2a5ea4', low: '#d4c0a2', glow: '#ffd296', glowAmt: 0.45, land: 0.85 },
  { h: 18.2, top: '#22386c', low: '#ee8448', glow: '#ff9048', glowAmt: 1, land: 0.5 },
  { h: 19.4, top: '#10183a', low: '#5e3450', glow: '#b8523e', glowAmt: 0.6, land: 0.15 },
  { h: 20.8, top: '#05080f', low: '#1b2c52', glow: '#2a3c66', glowAmt: 0.4, land: 0.05 },
  { h: 24, top: '#05080f', low: '#1b2c52', glow: '#2a3c66', glowAmt: 0.4, land: 0.05 },
];

const mix3 = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

/** The window's sky at `hour` (0..24, local time; any number wraps). */
export function skyAt(hour: number): Sky {
  const h = ((hour % 24) + 24) % 24;
  const i = Math.max(0, SKY.findIndex((a, j) => j < SKY.length - 1 && h >= a.h && h < SKY[j + 1].h));
  const a = SKY[i];
  const b = SKY[i + 1] ?? a;
  const raw = b.h > a.h ? (h - a.h) / (b.h - a.h) : 0;
  const k = raw * raw * (3 - 2 * raw);
  return {
    top: mix3(rgb(a.top), rgb(b.top), k),
    low: mix3(rgb(a.low), rgb(b.low), k),
    glow: mix3(rgb(a.glow), rgb(b.glow), k),
    glowAmt: mix(a.glowAmt, b.glowAmt, k),
    land: mix(a.land, b.land, k),
  };
}

/**
 * The real sun over the window (AX-D083). The window looks at Antigua's volcanoes, so its sky
 * follows Guatemala's clock (UTC-6, no daylight saving) and the true sunrise and sunset of the
 * day there, wherever the member is. NOAA's solar equations, accurate to a minute or two.
 */
const ANTIGUA = { lat: 14.5586, lon: -90.7295 } as const;
const GT_OFFSET_H = -6;
const DEG = Math.PI / 180;
/** The sun's centre 0.833° below the horizon: refraction and the sun's own radius. */
const ZENITH_DEG = 90.833;

/** Sunrise and sunset in Guatemala's local hours (e.g. 6.2, 17.5) for the day of `now`. */
export function sunTimes(now: Date = new Date()): { rise: number; set: number } {
  const gt = new Date(now.getTime() + GT_OFFSET_H * 3600e3);
  const start = Date.UTC(gt.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((Date.UTC(gt.getUTCFullYear(), gt.getUTCMonth(), gt.getUTCDate()) - start) / 86400e3) + 1;
  const g = ((2 * Math.PI) / 365) * (dayOfYear - 1);
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const lat = ANTIGUA.lat * DEG;
  const ha = Math.acos(Math.cos(ZENITH_DEG * DEG) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl)) / DEG;
  const toLocal = (utcMin: number): number => (((utcMin / 60 + GT_OFFSET_H) % 24) + 24) % 24;
  return { rise: toLocal(720 - 4 * (ANTIGUA.lon + ha) - eqTime), set: toLocal(720 - 4 * (ANTIGUA.lon - ha) - eqTime) };
}

/** The hours at which the SKY table puts sunrise and sunset; the real ones are mapped onto them. */
const TABLE_RISE = 6.3;
const TABLE_SET = 18.2;

/**
 * The hour to look up in the SKY and DAY tables now: Guatemala's clock, stretched so that today's
 * real sunrise lands on the table's sunrise and today's real sunset on its sunset. Pure in `now`.
 */
export function skyHourNow(now: Date = new Date()): number {
  const gt = new Date(now.getTime() + GT_OFFSET_H * 3600e3);
  const h = gt.getUTCHours() + gt.getUTCMinutes() / 60;
  const { rise, set } = sunTimes(now);
  if (h >= rise && h <= set) return TABLE_RISE + ((h - rise) / (set - rise)) * (TABLE_SET - TABLE_RISE);
  const night = 24 - (set - rise);
  const into = (((h - set) % 24) + 24) % 24;
  return (TABLE_SET + (into / night) * (24 - (TABLE_SET - TABLE_RISE))) % 24;
}
