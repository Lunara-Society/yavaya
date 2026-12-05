import AsyncStorage from '@react-native-async-storage/async-storage';
import { recordVisit, type Usage } from './arrange';
import type { CivilizationId } from './registry';

/**
 * Which civilizations this member opens, kept only on this phone, so the
 * places they use most stand at the front (civilizations/arrange.ts). It never
 * leaves the device. The member can turn it off and clear it in Ajustes.
 */
const KEY = 'yavaya.civ.usage.v1';
const ON_KEY = 'yavaya.civ.usage.on.v1';

export async function readUsage(): Promise<Usage> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Usage) : {};
  } catch {
    return {};
  }
}

/** Is arranging by use turned on? On unless the member turned it off. */
export async function usageOn(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ON_KEY)) !== 'off';
  } catch {
    return true;
  }
}

export async function setUsageOn(on: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(ON_KEY, on ? 'on' : 'off');
    if (!on) await AsyncStorage.removeItem(KEY);
  } catch {
    /* best-effort */
  }
}

/** One visit to a civilization, if the member allows it. */
export async function noteVisit(id: CivilizationId): Promise<void> {
  if (!(await usageOn())) return;
  try {
    const next = recordVisit(await readUsage(), id, Date.now());
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* best-effort: the ring simply keeps its last arrangement */
  }
}
