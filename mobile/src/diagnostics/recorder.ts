/**
 * Keeps the last fatal JavaScript error so the next launch can show it (AX-D053).
 * Installed by index.ts right after the first module, before the app loads. It
 * never swallows an error: the original handler still runs once the error is saved.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import type { Fatal } from './report';

export const FATAL_KEY = 'yavaya.jsfatal.v1';
const STACK_MAX = 1500;

type Handler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsLike = { getGlobalHandler(): Handler; setGlobalHandler(h: Handler): void };

function install(): void {
  const utils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    if (!isFatal) {
      previous(error, isFatal);
      return;
    }
    const e = error instanceof Error ? error : new Error(String(error));
    const fatal: Fatal = {
      message: `${e.name}: ${e.message}`,
      stack: (e.stack ?? '').slice(0, STACK_MAX),
      at: Date.now(),
      version: Constants.expoConfig?.version ?? '0.0.0',
    };
    void (async () => {
      try {
        await AsyncStorage.setItem(FATAL_KEY, JSON.stringify(fatal));
      } catch {
        /* best-effort: the crash still reaches the original handler */
      } finally {
        previous(error, isFatal);
      }
    })();
  });
}

install();
