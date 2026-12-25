import { plain } from '../roxi/guides/listen';
import { words } from '../roxi/writing/text';
import { foodsIn, timesIn, type FoodId, type Unit } from './foods';

/** An official price as the shopping list needs it: it goes to the telephone and stays there, for when there is no signal. */
export type ListPrice = { food: FoodId; unit: Unit; amount: number };

/** What may go with the name of a thing without making it another: "tomates maduros" are tomatoes, "queso crema" is not that cheese. */
const ALONG = new Set('un una uno dos tres cuatro cinco seis siete ocho nueve diez doce quince veinte medio media libra libras lb lbs kilo kilos kg quintal quintales litro litros galon galones docena docenas cajilla cajillas carton cartones onza onzas gramos bolsa bolsas bolsita bolsitas caja cajas cajita paquete paquetes lata latas botella botellas saco rollo rollos barra barras tubo unidad unidades tanque de del la el los las y para lavar ropa grande grandes pequeno pequenos pequena maduro maduros fresco frescos entero blanco blanca rojo rojos negro negros verde verdes one two three four five six half pound pounds dozen bag box of'.split(' '));

/** The official price of one line of the list, or nothing: "aceite de oliva" is not the oil of the basket. */
export function priceOf(what: string, prices: readonly ListPrice[]): { price: ListPrice; times: number; said: boolean } | null {
  const said = words(what).map((word) => plain(word));
  const [found, other] = foodsIn(said);
  if (!found || other || said.some((word, i) => (i < found.at || i >= found.end) && !ALONG.has(word) && !Number.isFinite(Number(word)))) return null;
  for (const food of found.foods) {
    const price = prices.find((one) => one.food === food);
    const many = price ? timesIn(what, price.unit) : null;
    if (price && many) return { price, ...many };
  }
  return null;
}

export type Estimate = { /** In cents. */ total: number; /** Of how many of the things it is. */ counted: number; all: number; /** Of some it did not say how much, and one was counted. */ guessed: boolean; /** Of how many the price is the official one. */ official: number };
/** What is still to be bought, with the price they wrote if they wrote one and the official one if not. */
export function estimate(things: ReadonlyArray<{ what: string; done?: true; price?: number }>, prices: readonly ListPrice[]): Estimate | null {
  const left = things.filter(({ done }) => !done);
  let [total, counted, official, guessed] = [0, 0, 0, false];
  for (const { what, price } of left) {
    if (price !== undefined) { total += Math.round(price * 100); counted += 1; continue; }
    const known = priceOf(what, prices);
    if (!known) continue;
    total += Math.round(known.price.amount * known.times);
    counted += 1;
    official += 1;
    if (!known.said) guessed = true;
  }
  return official ? { total, counted, all: left.length, guessed, official } : null;
}
