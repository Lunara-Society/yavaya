/**
 * The hand-over between the gravity engine (UI thread) and the 3D room.
 * Kept apart from scene.ts so the home screen can read it without loading
 * three.js: the 3D room is only loaded when it is about to be drawn.
 */
import type { Act } from '../../roxi/behavior';

/** What the UI thread hands over each frame: the gravity world, flattened. */
export type Snap = {
  t: number; mode: number; focus: number; entry: number;
  /** Per portal: x, y, z, s, a. */
  bodies: number[];
  /** Per portal: active, materialize, open, pointy. */
  mats: number[];
  /** Roxi's place on screen and how far she has stepped back. */
  roxi: { x: number; floorY: number; h: number; a: number; s: number; dx: number };
  clear: number[];
  /** The phone's lean in [-1, 1], from the app's one tilt sensor (AX-D034). */
  tilt: { x: number; y: number };
  /** Roxi's attention, eased on the UI thread: drives her body language in 3D as in 2D (nexus/roxiPuppet.ts). */
  mind: { look: number; nodAt: number; engage: number };
  /** What she is doing (roxi/behavior.ts): a rigged body plays the clip for it; her photograph reads only `mind`. */
  act?: Act;
  /** The world the member is looking inside (AX-D069), or -1. */
  inside?: number;
  /** Per portal: real events today (live feed); 0 when none. */
  activity: number[];
  /** When the member last touched the home, on the room clock (seconds). */
  touchedAt: number;
};
export const SNAP_BODY = 5;
export const SNAP_MAT = 4;
