import type { Medicine } from './careFacts';

/**
 * What another tool already found out, left for "Mis medicinas y citas" so its form opens filled in. It is a note inside the
 * app and not part of the screen's address: no link from outside can put a medicine in front of anybody.
 */
export type CareStart = { medicine: Omit<Medicine, 'id'> } | { visit: { at: Date; hasHour: boolean } };
let left: CareStart | null = null;
export const leaveForCare = (start: CareStart): void => { left = start; };
export function takeCareStart(): CareStart | null {
  const start = left;
  left = null;
  return start;
}
