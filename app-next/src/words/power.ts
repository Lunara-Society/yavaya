import type { IconName } from '../hub/icons';

/**
 * "¿Qué gasta tanta luz?": what is in a house, what each thing takes, and what a kilowatt costs in each country. Where every
 * number comes from is in docs/hogar/ELECTRICITY.md.
 */

/** How its use is set: hours or minutes a day, hours a week, how many there are, or always on. */
export type Use = 'hours' | 'minutes' | 'weekly' | 'count' | 'always';
export type ApplianceId = 'fridge' | 'freezer' | 'air' | 'fan' | 'shower' | 'tank' | 'stove' | 'rice' | 'micro' | 'iron' | 'washer' | 'tv' | 'led' | 'bulb' | 'pump' | 'computer' | 'router' | 'charger';
export type Appliance = {
  id: ApplianceId;
  name: string;
  icon: IconName;
  /** On average while it works, in watts. A fridge rests and starts again: this is over the whole day. */
  watts: number;
  use: Use;
  start: number; min: number; max: number; step: number;
};
const always = { use: 'always', start: 1, min: 1, max: 1, step: 1 } as const;
const daily = (start: number, max = 24) => ({ use: 'hours', start, min: 1, max, step: 1 }) as const;
const minutes = (start: number, max: number) => ({ use: 'minutes', start, min: 5, max, step: 5 }) as const;
const weekly = (start: number, max: number) => ({ use: 'weekly', start, min: 0.5, max, step: 0.5 }) as const;
const lamps = (start: number) => ({ use: 'count', start, min: 1, max: 24, step: 1 }) as const;

export const APPLIANCES: readonly Appliance[] = [
  { id: 'fridge', name: 'Refrigeradora', icon: 'fridge', watts: 65, ...always },
  { id: 'led', name: 'Focos LED', icon: 'led', watts: 9, ...lamps(6) },
  { id: 'tv', name: 'Televisor', icon: 'tv', watts: 100, ...daily(5) },
  { id: 'fan', name: 'Abanico', icon: 'fan', watts: 60, ...daily(8) },
  { id: 'iron', name: 'Plancha', icon: 'iron', watts: 1200, ...weekly(2, 20) },
  { id: 'air', name: 'Aire acondicionado', icon: 'air', watts: 1000, ...daily(8) },
  { id: 'shower', name: 'Ducha eléctrica', icon: 'shower', watts: 5000, ...minutes(20, 120) },
  { id: 'washer', name: 'Lavadora', icon: 'washer', watts: 500, ...weekly(3, 20) },
  { id: 'bulb', name: 'Focos viejos', icon: 'bulb', watts: 60, ...lamps(4) },
  { id: 'rice', name: 'Olla arrocera', icon: 'rice', watts: 700, ...minutes(30, 180) },
  { id: 'stove', name: 'Cocina eléctrica', icon: 'stove', watts: 1500, ...minutes(60, 300) },
  { id: 'micro', name: 'Microondas', icon: 'micro', watts: 1200, ...minutes(10, 120) },
  { id: 'pump', name: 'Bomba de agua', icon: 'pump', watts: 750, ...minutes(60, 300) },
  { id: 'computer', name: 'Computadora', icon: 'computer', watts: 150, ...daily(4) },
  { id: 'router', name: 'Internet', icon: 'router', watts: 8, ...always },
  { id: 'freezer', name: 'Congelador', icon: 'freezer', watts: 65, ...always },
  { id: 'tank', name: 'Tanque de agua caliente', icon: 'tank', watts: 3000, ...daily(2, 8) },
  { id: 'charger', name: 'Cargador', icon: 'charger', watts: 10, ...daily(3) },
];
/** What most houses have: somewhere to begin. */
export const COMMON: readonly ApplianceId[] = ['fridge', 'led', 'tv', 'fan'];

/** Something to try. `to` is how it is used then, or `share` what is left of what it takes. */
export type Idea = { id: string; of: ApplianceId; say: string; why?: string; change: { less: number } | { share: number } | { swap: ApplianceId; hours: number } };
export const IDEAS: readonly Idea[] = [
  { id: 'air-fan', of: 'air', say: '¿Y si 3 de esas horas usás abanico?', why: 'Un abanico gasta mucho menos que el aire.', change: { swap: 'fan', hours: 3 } },
  { id: 'shower-5', of: 'shower', say: '¿Y si se bañan 5 minutos menos al día?', change: { less: 5 } },
  { id: 'bulb-led', of: 'bulb', say: '¿Y si cambiás esos focos por LED?', why: 'Alumbran igual.', change: { share: 9 / 60 } },
  { id: 'tank-1', of: 'tank', say: '¿Y si lo encendés una hora menos al día?', why: 'Encendelo un rato antes del baño y apagalo después.', change: { less: 1 } },
  { id: 'fridge-15', of: 'fridge', say: '¿Y si la cuidás un poco?', why: 'Separala de la pared, limpiale la rejilla de atrás y no metás nada caliente. Puede gastar hasta un 15 % menos.', change: { share: 0.85 } },
  { id: 'iron-half', of: 'iron', say: '¿Y si planchás todo un solo día, media hora menos?', why: 'Cada vez que se calienta, gasta.', change: { less: 0.5 } },
  { id: 'stove-15', of: 'stove', say: '¿Y si cocinás 15 minutos menos, con la olla tapada?', change: { less: 15 } },
  { id: 'tv-1', of: 'tv', say: '¿Y si apagás la tele cuando nadie la ve, una hora al día?', change: { less: 1 } },
];

/** What one more kilowatt hour costs at home, at the end of 2026: somewhere to begin until they have their own bill at hand. */
export const PRICES: Readonly<Record<string, { price: number; currency: string; from: string }>> = {
  gt: { price: 1.5, currency: 'GTQ', from: 'EEGSA. En oriente y occidente es más.' },
  sv: { price: 0.21, currency: 'USD', from: 'CAESS, con IVA' },
  hn: { price: 6.51, currency: 'HNL', from: 'CREE, después de los primeros 50' },
  ni: { price: 6.5, currency: 'NIO', from: 'promedio de las casas' },
  cr: { price: 85, currency: 'CRC', from: 'ICE' },
  pa: { price: 0.18, currency: 'PAB', from: 'ENSA, hasta 300' },
  bz: { price: 0.44, currency: 'BZD', from: 'BEL' },
};

export const POWER = {
  title: '¿Qué gasta tanta luz?',
  line: 'Tocá lo que hay en tu casa y mirá cómo gira el medidor.',
  scene: (kilowatts: number, watts: number) => `Un medidor de luz. ${kilowatts} kilovatios hora al mes. Con todo encendido, ${watts} vatios`,
  month: 'al mes, más o menos',
  unit: 'kWh al mes',
  all: (watts: string) => `${watts} W a la vez`,
  none: 'Nada encendido',
  grid: 'En mi casa hay',
  more: 'Hay más cosas',
  first: 'Lo que más gasta',
  uses: {
    always: () => 'Día y noche',
    hours: (n: number) => (n === 1 ? '1 hora al día' : `${n} horas al día`),
    minutes: (n: number) => `${n} minutos al día`,
    weekly: (n: number) => (n === 0.5 ? 'media hora a la semana' : `${String(n).replace('.', ',')} ${n === 1 ? 'hora' : 'horas'} a la semana`),
    count: (n: number) => `${n === 1 ? '1 foco' : `${n} focos`}, 5 horas cada noche`,
  } as Readonly<Record<Use, (n: number) => string>>,
  change: (name: string) => `Cambiar cuánto se usa: ${name}`,
  share: (percent: number) => (percent < 1 ? 'casi nada' : `${percent} de cada 100`),
  ideas: '¿Y si…?',
  saves: (amount: string) => `${amount} menos al mes`,
  try: 'Probar', tried: 'Quitar',
  price: 'El precio de la luz',
  country: '¿Dónde vivís?',
  perKwh: (price: string, from: string) => `${price} por kWh. ${from}.`,
  bill: 'Con tu recibo sale exacto',
  paid: 'Lo que pagaste', paidHint: 'Total del recibo',
  used: 'Los kWh de ese mes', usedHint: 'Dice «consumo»',
  yours: (price: string) => `Pagás ${price} por kWh.`,
  close: 'Lo que marcaste se parece mucho a tu recibo.',
  over: (n: number) => `Lo que marcaste suma ${n} kWh más que tu recibo. Bajale horas a algo.`,
  under: (n: number) => `Tu recibo tiene ${n} kWh más de lo que marcaste. ¿Falta algo? Si no, hacé la prueba de abajo.`,
  leak: '¿Hay una fuga?',
  leakSteps: ['Apagá las luces y desconectá todo, también la refrigeradora.', 'Esperá cinco minutos y mirá tu medidor de verdad.', 'Si el disco sigue girando, o la lucecita sigue parpadeando, se está yendo luz o alguien está conectado a tu línea.'],
  leakThen: 'No lo toqués vos: llamá a un electricista o a la empresa de luz. Una fuga también puede quemar o dar corriente.',
  fair: 'Es un cálculo con lo que gasta cada aparato normalmente. El tuyo puede ser distinto: los vatios están en la plaquita de atrás.',
} as const;
