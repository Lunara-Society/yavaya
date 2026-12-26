/**
 * What this telephone keeps by itself about the turns of its owner (docs/TURNS.md): their slips, and the name and telephone
 * that they already wrote once. It goes nowhere.
 */
export type Slip = { code: string; at: number; shop: string; service: string };
const [SLIPS, ME] = ['yavaya-turnos-1', 'yavaya-turnos-yo'];
const MOST = 12;
const read = <T,>(key: string): T | null => { try { return JSON.parse(window.localStorage.getItem(key) ?? 'null') as T | null; } catch { return null; } };
const write = (key: string, value: unknown): void => { try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* A telephone that keeps nothing still books. */ } };
const isSlip = (one: unknown): one is Slip => typeof one === 'object' && one !== null && typeof (one as Slip).code === 'string' && Number.isFinite((one as Slip).at) && typeof (one as Slip).shop === 'string' && typeof (one as Slip).service === 'string';

export const keptSlips = (now = Date.now()): Slip[] => { const all = read<unknown[]>(SLIPS); return (Array.isArray(all) ? all.filter(isSlip) : []).filter(({ at }) => at > now - 3_600_000).sort((a, b) => a.at - b.at); };
export const keepSlip = (slip: Slip): void => write(SLIPS, [...keptSlips().filter(({ code }) => code !== slip.code), slip].slice(-MOST));
export const forgetSlip = (code: string): void => write(SLIPS, keptSlips().filter((one) => one.code !== code));

export type Me = { who: string; phone: string };
export const keptMe = (): Me | null => { const me = read<Me>(ME); return me && typeof me.who === 'string' && typeof me.phone === 'string' ? me : null; };
export const keepMe = (me: Me): void => write(ME, me);
