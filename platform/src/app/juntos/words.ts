import type { Portion } from '@/server/domains/together/parts';

export const fill = (text: string, values: Record<string, string | number>): string => Object.entries(values).reduce((said, [name, value]) => said.replaceAll(`{${name}}`, String(value)), text);

export type PortionWords = { units: Record<Portion['unit'], { one: string; many: string }> };
/** "20 libras": what so many parts weigh. */
export function saysPortion({ units }: PortionWords, { unit, each }: Portion, some = 1): string {
  const all = Math.round(each * some * 100) / 100;
  return all === 1 ? units[unit].one : fill(units[unit].many, { n: all });
}
