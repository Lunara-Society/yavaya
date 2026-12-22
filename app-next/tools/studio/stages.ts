import { gas } from '../../src/engine/insideGas.ts';
import { tap } from '../../src/engine/insideTap.ts';
import { toilet } from '../../src/engine/insideToilet.ts';

/** What can stand on the set. */
export const insides = { tap, toilet, gas } as const;
