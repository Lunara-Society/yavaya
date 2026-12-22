/**
 * The body's zones, in the words people use with a doctor. Left and right are the person's own,
 * as a doctor says them, not the viewer's. The numbers are the ones painted into bodyMesh.ts.
 */
export const ZONES: Record<number, string> = {
  1: 'Cabeza',
  2: 'Cara',
  3: 'Cuello o garganta',
  4: 'Pecho',
  5: 'Espalda alta',
  6: 'Boca del estómago',
  7: 'Vientre',
  8: 'Espalda baja',
  9: 'Cadera o ingle',
  10: 'Cadera por detrás',
  11: 'Hombro izquierdo',
  12: 'Hombro derecho',
  13: 'Brazo izquierdo',
  14: 'Brazo derecho',
  15: 'Codo izquierdo',
  16: 'Codo derecho',
  17: 'Antebrazo izquierdo',
  18: 'Antebrazo derecho',
  19: 'Mano izquierda',
  20: 'Mano derecha',
  21: 'Muslo izquierdo',
  22: 'Muslo derecho',
  23: 'Rodilla izquierda',
  24: 'Rodilla derecha',
  25: 'Pierna izquierda',
  26: 'Pierna derecha',
  27: 'Pie izquierdo',
  28: 'Pie derecho',
};

/** Zones seen from behind: choosing one turns the body around. */
export const BACK_ZONES: readonly number[] = [5, 8, 10];

