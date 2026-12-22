/** "¿Se te fue la luz?": the services a neighbour can report, and the two things they can say. */
export const BARRIO_SERVICES = ['power', 'water', 'internet'] as const;
export type BarrioService = (typeof BARRIO_SERVICES)[number];

export const BARRIO_STATES = ['out', 'back'] as const;
export type BarrioState = (typeof BARRIO_STATES)[number];
