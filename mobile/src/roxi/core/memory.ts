import AsyncStorage from '@react-native-async-storage/async-storage';
import { usageOn } from '../../civilizations/usage';
import { RECENT_MAX, addRecent } from './recent';

/**
 * Roxi Core, memory on the phone (Omnis IV): the last few things the member
 * looked for, so Search can offer them again. Kept only on this device, only
 * while "Recordar mis preferencias" is on in Ajustes (the same switch as the
 * home's arrangement), and erased when it is turned off. Roxi's memory on the
 * server is separate and follows the account's own rules.
 */
const KEY = 'yavaya.roxi.recent.v1';
export async function recentSearches(): Promise<string[]> {
  if (!(await usageOn())) return [];
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as string[]).slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

export async function rememberSearch(query: string): Promise<void> {
  if (!(await usageOn())) return;
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(addRecent(await recentSearches(), query)));
  } catch {
    /* best-effort */
  }
}

export async function forgetSearches(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    /* best-effort */
  }
}
