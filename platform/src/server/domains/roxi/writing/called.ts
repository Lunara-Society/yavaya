import { plain } from '../guides/listen';

/** The same thing has one name in Managua and another in San José. An ad has only the one its owner used. */
const NAMES = [
  'refri refrigeradora refrigerador nevera frigo', 'celular telefono cel movil', 'carro auto coche vehiculo', 'moto motocicleta', 'tele televisor television tv pantalla',
  'computadora compu computador laptop portatil', 'bici bicicleta', 'cocina estufa', 'abanico ventilador', 'sofa sillon mueble', 'cuarto habitacion pieza', 'terreno lote solar',
  'casa vivienda', 'apartamento apto departamento', 'zapatos tenis calzado', 'chinela sandalia', 'camisa blusa', 'pantalon jeans', 'bolso cartera bolsa', 'lentes anteojos gafas',
  'coche carriola cochecito', 'cuna moises', 'perro perrito cachorro perrita', 'gato gatito gatita', 'cerdo chancho', 'llanta neumatico', 'lancha bote', 'audifonos auriculares', 'aire acondicionado',
].map((names) => names.split(' '));

/** The words with an "s" less, so that "camas" finds "cama". Matches "camas"; rejects "gas" (too short). Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3C%3D%5Cw%7B3%7D%29s%24 */
const PLURAL = /(?<=\w{3})s$/;
const single = (word: string): string => plain(word).replace(PLURAL, '');

const MOST = 5;
/** What to look for, the best first: as they said it, as others say it, and only the thing without how it is. */
export function called(query: string): string[] {
  const words = query.split(' ').filter(Boolean);
  if (!words.length) return [];
  const others = (word: string) => NAMES.find((names) => names.some((name) => single(name) === single(word)))?.filter((name) => single(name) !== single(word)) ?? [];
  const singles = words.map(single);
  return [...new Set([query, singles.join(' '), ...singles.flatMap((word, i) => others(word).map((name) => [...singles.slice(0, i), name, ...singles.slice(i + 1)].join(' '))), ...(words.length > 1 ? [singles[0]!, ...others(singles[0]!)] : [])])].slice(0, words.length > 1 ? MOST + 2 : MOST);
}
