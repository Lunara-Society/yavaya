/** Land, weight and yield in the measures people here use. docs/hogar/MATERIALS-AND-MEASURES.md says where each comes from. */
export const VARA = 0.8359;
export const MANZANA = 10_000 * VARA * VARA;
export const HECTARE = 10_000;
export const ACRE = 4046.86;
export const PITCH = 105 * 68;
export const POUND = 0.45359237;
export const QUINTAL = 100 * POUND;
export const ARROBA = 25 * POUND;
export const TON = 1000;

export type Row = { name: string; value: number; unit: string };

export const landRows = (manzanas: number): Row[] => {
  const area = manzanas * MANZANA;
  return [
    { name: 'Hectáreas', value: area / HECTARE, unit: 'ha' },
    { name: 'Metros cuadrados', value: area, unit: 'm²' },
    { name: 'Varas cuadradas', value: manzanas * 10_000, unit: 'v²' },
    { name: 'Acres', value: area / ACRE, unit: '' },
    { name: 'Canchas de fútbol', value: area / PITCH, unit: '' },
  ];
};
export const weightRows = (quintals: number): Row[] => {
  const kilos = quintals * QUINTAL;
  return [
    { name: 'Libras', value: quintals * 100, unit: 'lb' },
    { name: 'Kilos', value: kilos, unit: 'kg' },
    { name: 'Arrobas', value: kilos / ARROBA, unit: '' },
    { name: 'Toneladas', value: kilos / TON, unit: 't' },
  ];
};
/** Quintals a manzana, as the rest of the world says it. */
export const yieldRows = (quintalsPerManzana: number): Row[] => {
  const perHectare = (quintalsPerManzana * QUINTAL * HECTARE) / MANZANA;
  return [
    { name: 'Kilos por hectárea', value: perHectare, unit: 'kg/ha' },
    { name: 'Toneladas por hectárea', value: perHectare / TON, unit: 't/ha' },
  ];
};

/** A figure with as many decimals as it can honestly have: none when it is large, two when it is small. */
export const figure = (value: number): string => value.toLocaleString('es-NI', { maximumFractionDigits: value >= 100 ? 0 : value >= 10 ? 1 : 2 });
