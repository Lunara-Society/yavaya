import { useSyncExternalStore } from 'react';
import { driver, type DriverState } from './driver';

/** The screen Roxi or the member opened, and what Roxi is doing now (driver.ts). */
export function useDriver(): DriverState {
  return useSyncExternalStore(driver.subscribe, driver.get);
}
