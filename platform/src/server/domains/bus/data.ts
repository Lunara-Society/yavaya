import 'server-only';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { openNetwork, type Network, type RawNetwork } from '@/ui/bus/network';
import { openPlaces, type Finder, type RawPlaces } from '@/ui/bus/places';

/** The same files that the telephone gets (docs/BUS.md, scripts/bus-data.mjs), opened once: for the page of each route and for Roxi. */
const read = <T,>(name: string): T => JSON.parse(readFileSync(path.join(process.cwd(), 'public', 'bus', name), 'utf8')) as T;
let network: Network | null = null;
let places: { main: Finder; shops: Finder } | null = null;
export const busNetwork = (): Network => (network ??= openNetwork(read<RawNetwork>('managua.json')));
export function busPlaces(): { main: Finder; shops: Finder } {
  if (!places) { const raw = read<RawPlaces>('managua-lugares.json'); places = { main: openPlaces(raw, busNetwork()), shops: openPlaces(read<RawPlaces>('managua-negocios.json'), null, raw) }; }
  return places;
}
export const BUS_PAGE = '/bus';
export const routePage = (ref: string): string => `${BUS_PAGE}/${ref.toLowerCase()}`;
