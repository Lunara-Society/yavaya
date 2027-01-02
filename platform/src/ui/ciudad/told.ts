import type { HouseKey } from '@/ui/plaza/houses';

/**
 * What the one box found (box.tsx), told to the parts of the city that come in their own time: what lives (alive.ts) runs a light
 * to it over the real streets, and what turns (turn.ts) asks for the city to be drawn again where it is now. Each of them is there
 * or it is not, and no answer waits for them.
 */
export const told: { found?: ((houses: readonly HouseKey[]) => void) | undefined; moved?: (() => void) | undefined } = {};
