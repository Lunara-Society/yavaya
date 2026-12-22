import { useEffect, useMemo } from 'react';
import { apiRequest } from '../../../mobile/src/business/api';
import { homeOffset } from '../atlas/bridgeFacts';
import { useLocal } from '../local/store';
import { MOON } from '../words/districts';
import type { Place } from '../work/moonFacts';
import type { Town } from './PlaceField';

const USUAL: Place = { latitude: 12.1364, longitude: -86.2514, hours: -6 };
const HOUR = 60;

/** Where a town is on the earth, and its clock. Asked for once and remembered: after that, the sky needs no connection. */
export function useWhere(town: Town | null): { place: Place; name: string } {
  const [known, setKnown] = useLocal<Record<string, Omit<Place, 'hours'>>>('puntos', {});
  const point = town ? known[town.id] : undefined;
  useEffect(() => {
    if (!town || point) return;
    const find = async () => {
      const reply = await apiRequest(`/api/places?point=${town.id}`);
      const found = (reply.body as { point?: Partial<Place> | null } | null)?.point;
      if (typeof found?.latitude === 'number' && typeof found.longitude === 'number') setKnown((before) => ({ ...before, [town.id]: { latitude: found.latitude!, longitude: found.longitude! } }));
    };
    void find();
  }, [point, setKnown, town]);
  return useMemo(() => (town && point ? { place: { ...point, hours: homeOffset(town.code) / HOUR }, name: town.name } : { place: USUAL, name: MOON.usual }), [point, town]);
}
