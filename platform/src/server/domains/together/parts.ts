import { plain } from '../roxi/guides/listen';
import { words } from '../roxi/writing/text';
import { foodsIn, timesIn, type FoodId } from '../prices/foods';

/** The sums of "Compremos juntos" (docs/TOGETHER.md). They read nothing from anywhere: the page does them while somebody writes, too. */

/** What some of the parts cost: a cent more rather than a cent short, or whoever pays all of it would lose. */
export const costOf = (totalMinor: number, parts: number, some = 1): number => Math.ceil((totalMinor * some) / parts);

/** What each part weighs, when what is written says how much there is: a quintal between ten is ten pounds. */
export type Portion = { unit: 'lb' | 'l' | 'dozen'; each: number };
const TO_WEIGH = ['quintal', 'quintales', 'libra', 'libras', 'lb', 'lbs', 'kilo', 'kilos', 'kg', 'pound', 'pounds'];
const TO_POUR = ['litro', 'litros', 'galon', 'galones'];
const TO_COUNT = ['docena', 'docenas', 'cajilla', 'cajillas', 'carton', 'cartones', 'dozen'];
export function portionOf(title: string, parts: number): Portion | null {
  const said = words(title).map((word) => plain(word));
  const unit = said.some((word) => TO_WEIGH.includes(word)) ? 'lb' : said.some((word) => TO_POUR.includes(word)) ? 'l' : said.some((word) => TO_COUNT.includes(word)) ? 'dozen' : null;
  const all = unit ? timesIn(title, unit) : null;
  if (!unit || !all?.said || !(parts > 0)) return null;
  const each = Math.round((all.times / parts) * 100) / 100;
  return each > 0 ? { unit, each } : null;
}

/** A medicine is for whoever it was prescribed to, and is not shared out by the spoonful. */
const NOT_SHARED = ['medicina', 'medicinas', 'medicamento', 'medicamentos', 'pastilla', 'pastillas', 'antibiotico', 'antibioticos', 'jarabe', 'inyeccion', 'inyecciones', 'vacuna', 'vacunas', 'insulina', 'pildora', 'pildoras', 'medicine', 'medicines', 'pills'];
export const isShared = (text: string): boolean => !words(text).some((word) => NOT_SHARED.includes(plain(word)));

/** What is in the sack, for its colour. */
export type Grain = 'red' | 'black' | 'white' | 'yellow' | 'brown';
const COLOURS: Readonly<Partial<Record<FoodId, Grain>>> = { beans_red: 'red', beans_silk: 'red', beans_poroto: 'red', beans_black: 'black', rice: 'white', rice_first: 'white', rice_second: 'white', sugar: 'white', maize: 'yellow', maize_yellow: 'yellow', potato: 'yellow' };
export const grainOf = (title: string): Grain => COLOURS[foodsIn(words(title).map((word) => plain(word)))[0]?.foods[0] ?? 'broom'] ?? 'brown';
