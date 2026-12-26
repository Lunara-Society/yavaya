import { plain } from '../roxi/guides/listen';
import { words } from '../roxi/writing/text';
import { table } from '@/server/domains/roxi/writing/table';

/**
 * The basic things whose official price Yavaya knows (docs/roxi/PRICES.md), how people call them, and how much of one a
 * line of the shopping list asks for. It reads nothing from anywhere, so the list uses it on the telephone, without signal.
 */
export const UNITS = ['lb', 'kg', 'g900', 'g500', 'l', 'dozen', 'each', 'roll', 'sachet', 'tube', 'matchbox', 'pads', 'cylinder', 'quintal'] as const;
export type Unit = (typeof UNITS)[number];
/** The people who weigh it, in grams, so that a kilo can be reckoned from a price by the pound. A quintal of the market is 46 kilos. */
const GRAMS: Partial<Record<Unit, number>> = { lb: 453.59237, kg: 1000, g900: 900, g500: 500, quintal: 46_000 };

/** In the order in which they are told when a word means several: the one most people buy, first. */
export const FOODS = {
  rice: ['arroz', 'rice'],
  rice_second: ['arroz', 'arroz corriente', 'arroz de segunda', 'rice'],
  rice_first: ['arroz', 'arroz de primera', 'arroz bueno', 'rice'],
  beans_red: ['frijol', 'frijoles', 'frijol rojo', 'frijoles rojos', 'beans', 'red beans'],
  beans_black: ['frijol', 'frijoles', 'frijol negro', 'frijoles negros', 'beans', 'black beans'],
  beans_silk: ['frijol de seda', 'frijoles de seda', 'frijol seda', 'frijol rojo de seda'],
  beans_poroto: ['poroto', 'porotos'],
  lentils: ['lenteja', 'lentejas', 'lentils'],
  maize: ['maiz', 'maiz blanco', 'corn', 'maize'],
  maize_yellow: ['maiz amarillo', 'yellow corn'],
  sorghum: ['maicillo', 'sorgo', 'millon', 'sorghum'],
  sugar: ['azucar', 'sugar'],
  oil: ['aceite', 'aceite de cocina', 'aceite para cocinar', 'aceite vegetal', 'cooking oil', 'oil'],
  beef: ['carne', 'carne de res', 'posta', 'posta de res', 'res', 'beef', 'meat'],
  pork: ['cerdo', 'carne de cerdo', 'posta de cerdo', 'chancho', 'carne de chancho', 'pork'],
  chicken: ['pollo', 'carne de pollo', 'gallina', 'chicken'],
  fish: ['pescado', 'chuleta de pescado', 'fish'],
  milk: ['leche', 'milk'],
  eggs: ['huevo', 'huevos', 'blanquillos', 'eggs'],
  cheese: ['queso', 'queso seco', 'cheese'],
  tortillas: ['tortilla', 'tortillas'],
  pinolillo: ['pinolillo', 'pinol'],
  pasta: ['pasta', 'pastas', 'espagueti', 'espaguetis', 'espagueti', 'macarrones', 'fideos', 'caracolitos', 'tallarines', 'spaghetti'],
  bread: ['pan', 'pan simple', 'bread'],
  tomato: ['tomate', 'tomates', 'jitomate', 'jitomates', 'tomate de cocinar', 'tomato', 'tomatoes'],
  onion: ['cebolla', 'cebollas', 'cebolla blanca', 'onion', 'onions'],
  potato: ['papas', 'potato', 'potatoes'],
  squash: ['ayote', 'ayotes', 'zapallo', 'pipian', 'squash'],
  pepper: ['chiltoma', 'chiltomas', 'chile dulce', 'chiles dulces', 'pimenton', 'pepper', 'peppers'],
  plantain: ['platano', 'platanos', 'platano verde', 'platanos verdes', 'plantain', 'plantains'],
  orange: ['naranja', 'naranjas', 'orange', 'oranges'],
  cabbage: ['repollo', 'repollos', 'cabbage'],
  laundry_soap: ['jabon', 'jabon de lavar', 'jabon de lavar ropa', 'jabon para lavar', 'laundry soap', 'soap'],
  detergent: ['detergente', 'detergente en polvo', 'detergent'],
  bath_soap: ['jabon de bano', 'jabon de olor', 'jabon para banarse', 'jabon de banarse', 'bath soap'],
  toothpaste: ['pasta dental', 'pasta de dientes', 'crema dental', 'toothpaste'],
  toothbrush: ['cepillo dental', 'cepillo de dientes', 'cepillos de dientes', 'toothbrush'],
  toilet_paper: ['papel higienico', 'papel de bano', 'papel sanitario', 'toilet paper'],
  pads: ['toallas sanitarias', 'toallas femeninas', 'kotex', 'pads'],
  deodorant: ['desodorante', 'deodorant'],
  matches: ['fosforos', 'cerillos', 'matches'],
  broom: ['escoba', 'escobas', 'broom'],
  gas: ['gas', 'gas butano', 'tanque de gas', 'tambo de gas', 'cilindro de gas', 'gas de cocina', 'gas para cocinar', 'gas propano', 'cooking gas'],
} as const satisfies Record<string, readonly string[]>;
export type FoodId = keyof typeof FOODS;
export const FOOD_IDS = Object.keys(FOODS) as readonly FoodId[];
export const isFood = (value: string): value is FoodId => value in FOODS;

/** Every way of saying one, the longest first: "jabón de baño" is not "jabón". */
const SAID = [...new Set(FOOD_IDS.flatMap((id): readonly string[] => FOODS[id]))].sort((a, b) => b.split(' ').length - a.split(' ').length || b.length - a.length).map((phrase) => ({ phrase, parts: phrase.split(' '), foods: FOOD_IDS.filter((id) => (FOODS[id] as readonly string[]).includes(phrase)) }));

export type Found = { foods: readonly FoodId[]; at: number; end: number };
/** What is named in these words, each one once, with where it is. "La papa" is one; "mi papá" is not. */
export function foodsIn(said: readonly string[]): Found[] {
  const found: Found[] = [];
  for (let i = 0; i < said.length; i += 1) {
    const one = SAID.find(({ parts }) => parts.every((part, k) => said[i + k] === part)) ?? (said[i] === 'papa' && ['la', 'de'].includes(said[i - 1] ?? '') ? { parts: ['papa'], foods: ['potato'] as const } : undefined);
    if (!one) continue;
    if (!found.some(({ foods }) => foods[0] === one.foods[0])) found.push({ foods: one.foods, at: i, end: i + one.parts.length });
    i += one.parts.length - 1;
  }
  return found;
}

/** What asks how much something is, whoever sells it. */
const ASKS = ['a cuanto esta', 'a cuanto estan', 'a cuanto anda', 'a cuanto andan', 'a cuanto va', 'a cuanto sale', 'a cuanto amanecio', 'a cuanto', 'a como esta', 'a como estan', 'a como anda', 'a como amanecio', 'a como', 'en cuanto esta', 'en cuanto estan', 'cuanto cuesta', 'cuanto cuestan', 'cuanto vale', 'cuanto valen', 'cuanto sale', 'que precio tiene', 'que precio tienen', 'que valor tiene', 'precio oficial', 'precios', 'precio', 'subio', 'subieron', 'bajo', 'bajaron', 'mas barato', 'mas barata', 'mas caro', 'mas cara', 'esta caro', 'esta cara', 'estan caros', 'estan caras', 'how much is', 'how much are', 'how much', 'price of', 'prices', 'price'].map((phrase) => phrase.split(' '));
/** What may stand around the question without making it about something else. */
const AROUND = new Set('hola buenas buenos dias tardes noches roxi por favor porfa oye mira y o e el la los las lo de del al un una unos unas que cual es esta estan hoy ahora ahorita dia mes ano semana libra libras lb kilo kilos kg litro litros docena docenas quintal quintales saco unidad medio media cajilla carton bolsa rollo tanque en mercado mercados super supermercado pulperia venta tienda tiendas pais aqui se me decime dime sabes sabe saber quiero quisiera anda tan muy mas menos otra vez official oficial oficiales the a an is are of for in today pound'.split(' '));

export type FoodQuestion = { foods: readonly (readonly FoodId[])[]; /** The whole basic basket. */ basket?: true };
/**
 * "¿A cuánto está el arroz?", "¿qué está más barato, el pollo o el pescado?". Only when there is nothing else in the
 * sentence: "¿a cuánto vendo el queso?", "¿cuánto cuesta una camisa naranja?" and "me subió el azúcar" ask for other things.
 */
export function foodAsked(text: string, place: { from: number; end: number } | null = null): FoodQuestion | null {
  const said = words(text).map((word) => plain(word));
  const left = new Set(said.keys());
  if (place) for (let i = place.from; i < place.end; i += 1) left.delete(i);
  const drop = (at: number, length: number) => { for (let i = at; i < at + length; i += 1) left.delete(i); };
  const asks = ASKS.find((phrase) => said.some((_, i) => phrase.every((part, k) => said[i + k] === part)));
  if (!asks) return null;
  drop(said.findIndex((_, i) => asks.every((part, k) => said[i + k] === part)), asks.length);
  const basket = said.findIndex((word, i) => word === 'canasta' && ['basica', 'familiar'].includes(said[i + 1] ?? 'basica'));
  const found = foodsIn(said);
  if (basket >= 0) drop(basket, 2);
  found.forEach(({ at, end }) => drop(at, end - at));
  // "Me subió el azúcar" is somebody's blood.
  if (said.includes('me') && ['subio', 'bajo'].includes(asks[0]!)) return null;
  if ([...left].some((i) => !AROUND.has(said[i]!) && !Number.isFinite(Number(said[i])))) return null;
  if (basket >= 0) return { foods: [], basket: true };
  return found.length ? { foods: found.map(({ foods }) => foods) } : null;
}

const NUMBERS: Readonly<Record<string, number>> = table({ un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, quince: 15, veinte: 20, medio: 0.5, media: 0.5, half: 0.5, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 });
const MEASURES: Readonly<Record<string, Unit | 'carton' | 'ounce' | 'gram' | 'gallon'>> = table({ libra: 'lb', libras: 'lb', lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb', kilo: 'kg', kilos: 'kg', kg: 'kg', quintal: 'quintal', quintales: 'quintal', litro: 'l', litros: 'l', galon: 'gallon', galones: 'gallon', docena: 'dozen', docenas: 'dozen', dozen: 'dozen', cajilla: 'carton', cajillas: 'carton', carton: 'carton', cartones: 'carton', onza: 'ounce', onzas: 'ounce', gramos: 'gram' });
const [IN_CARTON, IN_DOZEN, OUNCE, GALLON] = [30, 12, 28.349523125, 3.785411784];

/**
 * How many times the official price somebody will pay for this line: "2 libras de queso" is 2, "un kilo de arroz" is 2.2
 * when it goes by the pound. `null` when it is said in something that cannot be reckoned ("una bolsa de arroz"); one
 * when it says nothing, and then the answer tells that it counted one.
 */
export function timesIn(what: string, unit: Unit): { times: number; said: boolean } | null {
  const said = words(what).map((word) => plain(word));
  const at = said.findIndex((word) => word in MEASURES);
  const number = (i: number): number | undefined => { const value = said[i]; return value === undefined ? undefined : (NUMBERS[value] ?? (Number.isFinite(Number(value)) ? Number(value) : undefined)); };
  if (at >= 0) {
    const measure = MEASURES[said[at]!]!;
    // "Libra y media", "2 libras y media".
    const half = said[at + 1] === 'y' && ['media', 'medio'].includes(said[at + 2] ?? '') ? 0.5 : 0;
    const many = (number(at - 1) ?? 1) + half;
    if (measure === unit) return { times: many, said: true };
    const grams = measure === 'gram' ? 1 : measure === 'ounce' ? OUNCE : measure === 'carton' || measure === 'gallon' ? undefined : GRAMS[measure];
    // A hundred pounds go in the quintal that people carry home.
    if (measure === 'quintal' && unit === 'lb') return { times: many * 100, said: true };
    if (grams && GRAMS[unit]) return { times: (many * grams) / GRAMS[unit], said: true };
    if (unit === 'dozen' && measure === 'carton') return { times: (many * IN_CARTON) / IN_DOZEN, said: true };
    if (unit === 'l' && measure === 'gallon') return { times: many * GALLON, said: true };
    return null;
  }
  const many = said.map((_, i) => number(i)).find((value) => value !== undefined);
  if (['bolsa', 'bolsas', 'bolsita', 'caja', 'cajas', 'paquete', 'paquetes', 'lata', 'latas', 'botella', 'botellas', 'saco'].some((word) => said.includes(word)) && !['sachet', 'pads', 'matchbox', 'roll'].includes(unit)) return null;
  if (many === undefined) return { times: 1, said: false };
  if (unit === 'dozen') return { times: many / IN_DOZEN, said: true };
  // "3 cebollas" are not three pounds.
  return GRAMS[unit] || unit === 'l' ? null : { times: many, said: true };
}
