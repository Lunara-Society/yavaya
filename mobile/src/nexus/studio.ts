/* eslint-disable ts-patterns/no-magic-numbers -- a lighting table: each number is a share of the studio's light, seams, floor projection or dust */
/**
 * The living black studio (Omnis, chapter I, section 04). Darkness is the
 * material; light answers to what is happening. The studio is in one of nine
 * states, chosen each frame from the mode, the district in front of Roxi and
 * how long the room has been left alone. Each state has a look: how much key
 * light, how bright the light seams in the walls, how strongly the floor
 * projects, and how much dust hangs in the light.
 *
 * The floor is a temporary projection surface: what it shows follows the
 * district (product cells for commerce, routes for mobility, a floor plan for
 * homes, a network for communities, calm waves for places of rest, a map in
 * Atlas), and with nothing to show it goes back to darkness.
 *
 * Urgency is a state with its own look, but nothing turns it on yet: the app
 * has no real urgent signal, and the studio never invents one.
 *
 * Pure and worklet-safe (tested under node; read on the UI thread per frame).
 */
import { KIND_OF_DISTRICT } from '../listing/schema.ts';
import { PORTALS } from './portals.ts';

export const STATES = ['resting', 'discovery', 'commerce', 'communication', 'geographic', 'relaxation', 'urgency', 'focus', 'inactivity'] as const;
export type StudioState = (typeof STATES)[number];
const S = Object.fromEntries(STATES.map((s, i) => [s, i])) as Record<StudioState, number>;

/**
 * What the floor projects. The numbers are fixed (the stage shader reads them), so 'grid' (product
 * boxes), 'plan' (a floor plan) and 'network' (a web of nodes and lines) keep their places but are
 * retired: the owner asked on 5 Dec 2026 to remove the squares and rectangles, then the web of lines
 * and dots, from the floor, and no district uses them any more.
 */
export const FLOORS = ['none', 'rings', 'grid', 'routes', 'plan', 'network', 'map', 'calm'] as const;
export type FloorKind = (typeof FLOORS)[number];
const F = Object.fromEntries(FLOORS.map((f, i) => [f, i])) as Record<FloorKind, number>;

/** Per state: key light, wall seams, floor projection strength, dust. */
export const LOOKS: Readonly<Record<StudioState, readonly [number, number, number, number]>> = {
  resting: [0.72, 0.5, 0, 0.5],
  discovery: [1, 1, 0.55, 1],
  commerce: [1.05, 0.75, 1, 0.8],
  communication: [0.95, 0.7, 0.9, 0.9],
  geographic: [0.9, 0.4, 1, 0.6],
  relaxation: [0.78, 0.35, 0.7, 0.5],
  urgency: [1.1, 1.2, 0.9, 0.3],
  focus: [0.88, 0.45, 0, 0.35],
  inactivity: [0.45, 0.22, 0, 0.25],
};
export const LOOK_TABLE: readonly (readonly number[])[] = STATES.map((s) => LOOKS[s]);

const STATE_OF_KIND: Readonly<Record<string, StudioState>> = {
  product: 'commerce', business: 'commerce', property: 'commerce', job: 'commerce', service: 'commerce',
  transport: 'geographic', community: 'communication', animal: 'communication', education: 'communication',
  place: 'relaxation', other: 'discovery',
};
/** Places of rest and care keep a quiet studio whatever their listing kind. */
const CALM = new Set(['sanctuary', 'salud', 'violeta']);

const FLOOR_OF_DISTRICT: Readonly<Record<string, FloorKind>> = {
  mercadito: 'rings', campo: 'rings', negocios: 'rings', yavayago: 'rings', work: 'rings', services: 'rings',
  movilidad: 'routes', hogar: 'rings',
  community: 'rings', barrio: 'rings', diaspora: 'rings', aprender: 'rings', animals: 'rings',
  sanctuary: 'calm', salud: 'calm', violeta: 'calm',
};

export const stateOfDistrict = (id: string): StudioState => (CALM.has(id) ? 'relaxation' : STATE_OF_KIND[KIND_OF_DISTRICT[id] ?? 'other'] ?? 'discovery');
export const floorOfDistrict = (id: string): FloorKind => FLOOR_OF_DISTRICT[id] ?? 'rings';

/** Per portal (in PORTALS order), its state and floor, as numbers for the UI thread. */
export const STATE_OF_PORTAL: readonly number[] = PORTALS.map((p) => S[stateOfDistrict(p.id)]);
export const FLOOR_OF_PORTAL: readonly number[] = PORTALS.map((p) => F[floorOfDistrict(p.id)]);

/** Seconds alone before the studio rests, and before it goes inactive. */
export const REST_S = 14;
export const INACTIVE_S = 45;
const MODE_ATLAS = 1;
const MODE_DIRECTO = 2;

/** The studio's state and floor now. `mode`: 0 Nexus, 1 Atlas, 2 Directo; `focus`: the portal in front of Roxi or -1. */
export function studioNow(mode: number, focus: number, idleS: number, urgent: boolean): { state: number; floor: number } {
  'worklet';
  if (urgent) return { state: S.urgency, floor: focus >= 0 ? FLOOR_OF_PORTAL[focus] : F.rings };
  if (idleS >= INACTIVE_S) return { state: S.inactivity, floor: F.none };
  if (idleS >= REST_S) return { state: S.resting, floor: F.none };
  if (mode === MODE_ATLAS) return { state: S.geographic, floor: F.map };
  if (mode === MODE_DIRECTO) return { state: S.focus, floor: F.none };
  if (focus < 0) return { state: S.discovery, floor: F.rings };
  return { state: STATE_OF_PORTAL[focus], floor: FLOOR_OF_PORTAL[focus] };
}

export const stateId = (s: StudioState): number => S[s];
export const floorId = (f: FloorKind): number => F[f];
