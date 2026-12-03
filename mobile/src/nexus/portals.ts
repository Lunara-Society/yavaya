import { DISTRICTS } from '../districts/registry.ts';

/**
 * The sixteen portals of the Nexus home: the fifteen districts as the website
 * has them, plus Espacio Violeta (the website's own space at /violeta). Words
 * come from the district registry; nothing here is a count or a listing.
 */
export type Portal = {
  id: string;
  name: string;
  line: string;
  accent: string;
  /** A native district screen, or a website page opened inside the app. */
  open: { kind: 'district'; id: string } | { kind: 'web'; path: string };
};

const VIOLET = '#C59BFF';

export const PORTALS: readonly Portal[] = [
  ...DISTRICTS.map((d): Portal => ({ id: d.id, name: d.name.es, line: d.line.es, accent: d.accent, open: { kind: 'district', id: d.id } })),
  { id: 'violeta', name: 'Espacio Violeta', line: 'Un lugar protegido para mujeres', accent: VIOLET, open: { kind: 'web', path: '/violeta' } },
];

export const portalById = (id: string): Portal | undefined => PORTALS.find((p) => p.id === id);
