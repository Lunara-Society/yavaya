/** Why the app last closed, from Android's own record (AX-D053). Null on the web and before Android 11. */
import { requireOptionalNativeModule } from 'expo';

export type LastExit = { reason: number; description: string; timestamp: number; status: number; trace: string };

const native = requireOptionalNativeModule<{ lastExit(): LastExit | null }>('YavayaDiagnostics');

export function lastExit(): LastExit | null {
  try {
    return native ? native.lastExit() : null;
  } catch {
    return null;
  }
}
