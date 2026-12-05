import { CIVILIZATIONS } from '../civilizations/registry.ts';

/**
 * The portals of the Nexus home: the fifteen civilizations of Omnis chapter II,
 * in the owner's order (civilizations/registry.ts). YavayaGo is not a portal of
 * its own; it lives inside Movilidad. Words come from the registry; nothing
 * here is a count or a listing.
 */
export type Portal = {
  id: string;
  name: string;
  line: string;
  accent: string;
  /** A native district screen, or a website page opened inside the app. */
  open: { kind: 'district'; id: string } | { kind: 'web'; path: string };
};

export const PORTALS: readonly Portal[] = CIVILIZATIONS.map((c): Portal => ({ id: c.id, name: c.name, line: c.line, accent: c.accent, open: c.open }));

export const portalById = (id: string): Portal | undefined => PORTALS.find((p) => p.id === id);
