import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';
import { SCREEN_CHOICE_KEY, SCREEN_OFF, screenIsOff } from './screenChoice';

async function stored(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(SCREEN_CHOICE_KEY);
  } catch {
    // A locked store reads as "on": the screen's normal state.
    return null;
  }
}

async function keep(off: boolean): Promise<void> {
  try {
    if (off) await SecureStore.setItemAsync(SCREEN_CHOICE_KEY, SCREEN_OFF);
    else await SecureStore.deleteItemAsync(SCREEN_CHOICE_KEY);
  } catch {
    // The choice still holds for this visit; it is only not remembered.
  }
}

/** The member's on/off choice for the Mirador screen: null until the phone has answered. */
export function useScreenChoice() {
  const [off, setOff] = useState<boolean | null>(null);
  useEffect(() => {
    let current = true;
    async function load() {
      const value = await stored();
      if (current) setOff(screenIsOff(value));
    }
    void load();
    return () => { current = false; };
  }, []);
  const turnOff = useCallback(() => { setOff(true); void keep(true); }, []);
  const turnOn = useCallback(() => { setOff(false); void keep(false); }, []);
  return { off, turnOff, turnOn };
}
