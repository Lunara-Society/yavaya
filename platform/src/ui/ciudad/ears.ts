/**
 * Who hears the city (sound.ts), and nobody until somebody asks for it: what moves says here what it does, and if there is no
 * sound it is as if it had said nothing. `across`: from the left of the screen, 0, to its right, 1.
 */
export type Heard = 'wakes' | 'touch' | 'place' | 'door';
export const ears: { hear?: ((what: Heard, across?: number) => void) | undefined; /** The city is in sight, or it is not. */ near?: ((seen: boolean) => void) | undefined; seen?: boolean } = {};
