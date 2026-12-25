import type { ListingCategory, ListingCondition } from '@/server/domains/mercadito/rules';
import { plain, sound } from '../guides/listen';
import { coinOf } from './notebook';
import { countryIn, read, type Quantity } from './read';
import { capital, DIGITS, findWords, firstOf, placeIn, words } from './text';

/**
 * An ad, from how people say it: "vendo una cama matrimonial, casi nueva, en 200 dólares en Masaya". What was said is
 * read at once, what is missing is asked one thing at a time, and at the end there is a link that opens the ad written
 * (ui/mercadito/ready.ts). She publishes nothing: the photo, the town and the button are the seller's.
 */
export type Ad = {
  what?: string;
  /** As a number. Empty when they said that they would put it themselves. */
  price?: string;
  currency?: string;
  /** What the price is for, when it is not for everything: "cada uno", "la hora", "al mes". */
  per?: string;
  condition?: ListingCondition;
  place?: string;
  /** What else whoever buys should know, in their own words. Empty when there is nothing. */
  more?: string;
  rent?: true;
};
export type AdSlot = 'what' | 'price' | 'condition' | 'more';

const heardAs = (phrases: readonly string[]): string[] => phrases.map((phrase) => phrase.split(' ').map(sound).join(' '));

/** Somebody who has the thing in their hand. */
const OFFERS = heardAs(['vendo', 'vendemos', 'se vende', 'se venden', 'estoy vendiendo', 'estamos vendiendo', 'pongo en venta', 'remato', 'alquilo', 'rento', 'se alquila', 'se renta', 'doy en alquiler', 'ofrezco', 'i am selling', 'i m selling', 'selling my', 'for sale']);
/** Somebody who asks her for the ad itself. */
const AD_WANTED = heardAs(['haceme un anuncio', 'haceme el anuncio', 'hazme un anuncio', 'hazme el anuncio', 'hacer un anuncio', 'hagamos un anuncio', 'escribime un anuncio', 'escribeme un anuncio', 'poner un anuncio', 'publicar un anuncio', 'crear un anuncio', 'preparame un anuncio', 'publicame', 'anunciame', 'haceme la publicacion', 'hazme la publicacion', 'hacer una publicacion', 'write an ad', 'make an ad', 'write me an ad']);
/** What they want to do, before the thing. */
const WANTS = heardAs(['quiero vender', 'quisiera vender', 'necesito vender', 'me gustaria vender', 'ayudame a vender', 'ayudeme a vender', 'me ayudas a vender', 'como vendo', 'como hago para vender', 'como publico', 'como subo', 'como anuncio', 'subir fotos de', 'subir', 'quiero deshacerme de', 'deshacerme de', 'quiero salir de', 'salir de', 'poner', 'quiero anunciar', 'quiero publicar', 'quiero alquilar', 'quiero rentar', 'poner en venta', 'poner a la venta', 'vender', 'bender', 'publicar', 'anunciar', 'want to sell', 'sell']);
const RENTS = heardAs(['alquilo', 'alquilar', 'rento', 'rentar', 'alquiler', 'alquila', 'renta', 'for rent', 'rent out']);
/** They have something else on their mind: that nobody buys, how much to ask, or whether it is wise. */
const NOT_THIS = heardAs(['no me compra', 'no me compran', 'nadie', 'no se vende', 'no vendo', 'no puedo vender', 'no quiero vender', 'no estoy vendiendo', 'mas clientes', 'clientes', 'vender mas', 'cuanto', 'a como', 'en cuanto', 'cobro', 'cobrar', 'conviene', 'negocio', 'emprender', 'empezar', 'lista de precios', 'la lista', 'mi lista', 'catalogo', 'ganancia', 'no gano', 'una carta', 'facebook', 'estafa', 'estafaron', 'robado', 'me escribieron', 'me mandaron', 'mensaje', 'que hago', 'que le digo', 'que contesto', 'regatea', 'regatean', 'rebaja', 'recibo', 'cotizacion', 'nombre para', 'how much']);
/** She does not write ads for these. */
const NEVER = heardAs(['pistola', 'pistolas', 'revolver', 'arma', 'armas', 'escopeta', 'rifle', 'municiones', 'balas', 'granada de mano', 'marihuana', 'mariguana', 'cocaina', 'droga', 'drogas', 'cedula falsa', 'titulo falso', 'papeles falsos', 'handgun', 'cocaine', 'marijuana']);
/** "Pistola de silicón", "pistola de pintar": a tool. */
const TOOL = sound('de');
export function refused(message: string): boolean {
  const heard = words(message).map(sound);
  const found = firstOf(heard, NEVER);
  return found !== null && !(heard[found.at]!.startsWith(sound('pistola')) && heard[found.end] === TOOL && heard[found.end + 1] !== sound('fuego'));
}

/** Do they want to sell this? `sure`: what she learned says that it is about selling. */
export function sells(message: string, sure: boolean): boolean {
  const heard = words(message).map(sound);
  if (firstOf(heard, NOT_THIS)) return false;
  const offer = firstOf(heard, OFFERS);
  // "La casa que alquilo": where they live, and nothing they offer.
  return sure || firstOf(heard, AD_WANTED) !== null || (offer !== null && heard[offer.at - 1] !== sound('que'));
}

const LIKE_NEW = heardAs(['casi nuevo', 'casi nueva', 'casi nuevos', 'casi nuevas', 'como nuevo', 'como nueva', 'como nuevos', 'como nuevas', 'seminuevo', 'seminueva', 'poco uso', 'like new']);
const FOR_PARTS = heardAs(['para repuestos', 'para repuesto', 'para reparar', 'para arreglar', 'no funciona', 'no enciende', 'no arranca', 'descompuesto', 'descompuesta', 'mal estado', 'for parts']);
const USED = heardAs(['muy buen estado', 'en buen estado', 'buen estado', 'excelente estado', 'buenas condiciones', 'bien cuidado', 'bien cuidada', 'segunda mano', 'usado', 'usada', 'usados', 'usadas', 'used', 'good condition']);
const NEW = heardAs(['sin estrenar', 'sin usar', 'sin uso', 'sellado', 'sellada', 'nuevo', 'nueva', 'nuevos', 'nuevas', 'brand new', 'new']);
const CONDITIONS: ReadonlyArray<readonly [ListingCondition, readonly string[]]> = [['like_new', LIKE_NEW], ['for_parts', FOR_PARTS], ['used', USED], ['new', NEW]];

/** The words that say in which part of the Mercadito a thing goes. The first list that has one of the words of its name wins. */
const KINDS: ReadonlyArray<readonly [ListingCategory, ReadonlySet<string>]> = ([
  ['real_estate', 'casa casas apartamento apto departamento cuarto cuartos habitacion pieza terreno terrenos lote lotes solar finca quinta local bodega oficina manzana manzanas house apartment room land'],
  ['services', 'clase clases servicio servicios corte cortes reparacion reparaciones transporte flete fletes mudanza mudanzas limpieza costura masaje masajes jardineria albanileria plomeria fontaneria fotografia traduccion cuido manicure pedicure trenzas lessons'],
  ['vehicles', 'moto motos motocicleta carro carros auto autos vehiculo camioneta camion camiones bus microbus van taxi mototaxi caponera tuktuk lancha panga llanta llantas rin rines motor bateria toyota hyundai kia nissan honda yamaha suzuki bajaj genesis pulsar hilux motorcycle car truck'],
  ['electronics', 'celular celulares telefono telefonos iphone samsung xiaomi redmi motorola huawei tablet ipad laptop computadora compu computador impresora monitor tele televisor televisores television pantalla parlante parlantes bocina audifonos camara consola playstation ps4 ps5 xbox nintendo router cargador phone tv computer'],
  ['sports', 'bici bicicleta bicicletas pesas pelota balon guante guantes patines patineta skate caminadora raqueta tacos bate gimnasio bike bicycle'],
  ['fashion', 'ropa zapato zapatos tenis vestido vestidos camisa camisas blusa blusas pantalon pantalones jeans falda faldas bolso cartera reloj cadena anillo aretes lentes sandalias chinelas uniforme uniformes gorra traje perfume maquillaje clothes shoes dress'],
  ['home', 'cama camas colchon colchones refri refrigeradora refrigerador nevera cocina estufa horno microondas licuadora lavadora secadora abanico ventilador aire mesa mesas silla sillas mecedora mecedoras sofa sillon mueble muebles ropero gavetero comedor escritorio espejo cuna coche andadera hamaca hamacas cortinas olla ollas plancha tanque lampara bed fridge table chair couch'],
] as const).map(([category, names]) => [category, new Set(names.split(' ').map(sound))] as const);
export function categoryOf(ad: Ad): ListingCategory {
  const said = words(ad.what ?? '').map(sound);
  // The thing comes first: "mesa para la casa" is a table.
  for (const word of said) { const kind = KINDS.find(([, names]) => names.has(word)); if (kind) return kind[0]; }
  return 'classifieds';
}
/** A house and a class have no "used". */
export const hasCondition = (ad: Ad): boolean => !ad.rent && !['real_estate', 'services'].includes(categoryOf(ad)) && !EATEN.has(sound(words(ad.what ?? '')[0] ?? ''));
const EATEN = new Set('tamales tamal nacatamales nacatamal pan queso cuajada crema leche huevos pollo pollos gallina gallinas gallo cerdo cerdos chancho chanchos vaca vacas ternero caballo caballos perro perros perrito perritos gato gatos conejo conejos comida frijoles arroz maiz fruta frutas verduras tortillas rosquillas pupusas baleadas cafe miel postres pasteles pastel queques plantas planta lena food eggs'.split(' ').map(sound));

/** What a number measures, and is no price: "14 pies", "125 cc". */
const SPECS = new Set(['cc', 'gb', 'tb', 'mb', 'ram', 'pulgadas', 'pulgada', 'pies', 'pie', 'plazas', 'puertas', 'metros', 'metro', 'mts', 'mt', 'm2', 'varas', 'manzanas', 'cuartos', 'habitaciones', 'banos', 'w', 'watts', 'v', 'voltios', 'hp', 'km', 'kms', 'kilometros', 'anos', 'meses', 'velocidades', 'quemadores', 'gavetas', 'sillas', 'piezas', 'personas', 'btu', 'inches', 'years', 'kilometers']);
const NAMED = new Set(['talla', 'numero', 'modelo', 'iphone', 'galaxy', 'redmi', 'note', 'serie', 'aro', 'rin', 'ps', 'del', 'ano', 'mide', 'tiene', 'de', 'con', 'size', 'model']);
const ASKING = new Set(['en', 'por', 'a', '$', 'precio', 'pido', 'vale', 'cuesta', 'es', 'son', 'for', 'price']);
const [YEARS_FROM, YEARS_TO, CHEAPEST] = [1950, 2035, 5];
function priceOf(all: readonly Quantity[], asked: boolean): Quantity | null {
  const usable = all.filter(({ unit, percent, people, size, watts, value, after }) => !unit && !percent && !people && !size && !watts && value > 0 && !SPECS.has(after[0] ?? ''));
  const money = usable.find((quantity) => quantity.money);
  const cued = usable.filter(({ before, value }) => ASKING.has(before[0] ?? '') && value >= CHEAPEST);
  const loose = usable.filter(({ before, value }) => !NAMED.has(before[0] ?? '') && value >= (asked ? 1 : CHEAPEST) && !(value >= YEARS_FROM && value <= YEARS_TO && !asked));
  return money ?? cued[cued.length - 1] ?? loose[loose.length - 1] ?? (asked ? usable[usable.length - 1] ?? null : null);
}

/** Between two things said about it. Matches the comma of "cama, casi nueva" and a full stop; rejects the ones inside "1,500.50". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%2C%28%3F%21%5Cd%29%7C%5B%3B%5Cn%5D%7C%5C.%28%3F%3D%5Cs%7C%24%29 */
const BREAK = /,(?!\d)|[;\n]|\.(?=\s|$)/g;
/** After the price: "80 cada uno", "200 la hora", "100 al mes". */
const PER = ['cada uno', 'cada una', 'c u', 'la hora', 'por hora', 'la docena', 'por docena', 'la libra', 'por libra', 'el kilo', 'el quintal', 'el galon', 'el litro', 'la unidad', 'la noche', 'por noche', 'el dia', 'por dia', 'la semana', 'por semana', 'al mes', 'por mes', 'mensual', 'mensuales', 'la clase', 'el par', 'each', 'a month', 'an hour'];
/** The towns people sell from, for whoever writes them without capitals or accents. Any other one counts when it has its capital. */
const TOWNS = new Map(('Granada León Chinandega Diriamba Jinotepe Nandaime Rivas Masatepe Nindirí Ticuantepe Tipitapa Corinto Somoto Ocotal Matagalpa Jinotega Estelí Masaya Managua Boaco Juigalpa Bluefields Nagarote '
  + 'Antigua Escuintla Cobán Mixco Xela Quetzaltenango Huehuetenango Chimaltenango Jalapa Zacapa Chiquimula Mazatenango Retalhuleu Petén Tegucigalpa Choluteca Comayagua Choloma Juticalpa Danlí Siguatepeque Tela Olanchito '
  + 'Soyapango Sonsonate Usulután Ahuachapán Cojutepeque Zacatecoluca Metapán Mejicanos Alajuela Heredia Cartago Puntarenas Liberia Limón Turrialba Nicoya Chiriquí Chitré Penonomé Arraiján Boquete Tapachula Oaxaca Veracruz Puebla Monterrey Guadalajara Tijuana Mérida Belmopán').split(' ').map((town) => [plain(town), town] as const));
/** Not the thing: a question, or a word that says nothing of it. */
const ASKS = new Set(['como', 'cual', 'donde', 'cuando', 'que', 'si', 'puedo', 'puedes', 'podes', 'me', 'ayudame', 'ayuda', 'gracias', 'how', 'where', 'can', 'please', 'soy']);
const VAGUE = new Set(['productos', 'producto', 'cosas', 'cosa', 'algo', 'todo', 'articulos', 'articulo', 'anuncio', 'anuncios', 'venta', 'ventas', 'publicacion', 'esto', 'eso', 'something', 'stuff', 'aqui']);
const MATERIAL = new Set(['madera', 'metal', 'cuero', 'oro', 'plata', 'hierro', 'aluminio', 'vidrio', 'plastico', 'tela', 'concreto', 'piel', 'acero', 'buenas', 'excelente', 'perfecto', 'perfectas', 'muy', 'mal', 'efectivo', 'cuotas', 'abonos', 'su', 'caja', 'good', 'color', 'uso', 'todo', 'todos', 'mis', 'tu', 'una', 'un', 'unos', 'esta', 'este', 'forma', 'internet', 'mercadito', 'facebook']);
const LEAD = new Set(['mi', 'mis', 'un', 'una', 'unos', 'unas', 'el', 'la', 'los', 'las', 'este', 'esta', 'estos', 'estas', 'ese', 'esa', 'de', 'del', 'que', 'lo', 'para', 'por', 'algo', 'hola', 'buenas', 'buenos', 'dias', 'tardes', 'noches', 'roxi', 'favor', 'y', 'a', 'en', 'con', 'my', 'the', 'an', 'some', 'venta', 'vender', 'anuncio', 'cosas', 'cosa', 'something', 'things', 'tengo', 'tenemos', 'hago', 'hacemos', 'es', 'ya']);
const TRAIL = new Set(['en', 'de', 'del', 'por', 'a', 'y', 'con', 'que', 'para', 'es', 'esta', 'son', 'precio', 'urgente', 'urge', 'la', 'el', 'lo', 'pido', 'vale', 'cuesta', 'barato', 'barata', 'favor', 'roxi', 'soy', 'for', 'in', 'at', 'vender', 'venderla', 'venderlo', 'uso', 'ocupo', 'quiero', 'necesito', 'rapido', 'yavaya', 'aqui']);
const [LONGEST_TITLE, LONGEST_MORE, LONGEST_NAMELESS] = [10, 300, 5];
/** "Tengo una refri que ya no uso y quiero venderla": the thing ends at the "que". */
const STORY = heardAs(['lo que vendo', 'lo que hago', 'y sacar', 'que ya no', 'que no uso', 'que no ocupo', 'y la quiero', 'y lo quiero', 'y quiero', 'y necesito', 'y quisiera', 'porque', 'me podes', 'me puedes', 'me ayudas', 'ayudame', 'como hago', 'como la', 'como lo', 'para vender', 'that i']);

const trimmed = (raw: readonly string[]): string => {
  const kept = [...raw];
  while (kept.length && LEAD.has(plain(kept[0]!))) kept.shift();
  while (kept.length && TRAIL.has(plain(kept[kept.length - 1]!))) kept.pop();
  return kept.join(' ');
};

const OPENERS = [...AD_WANTED, ...OFFERS, ...WANTS].sort((a, b) => b.split(' ').length - a.split(' ').length);
const BEFORE_PRICE = new Set(['$', 'en', 'por', 'a', 'precio', 'es', 'pido', 'vale', 'cuesta', 'de', 'c', 'q', 'l', 'for']);
const AFTER_PRICE = new Set(['cordobas', 'cordoba', 'dolares', 'dolar', 'quetzales', 'lempiras', 'colones', 'pesos', 'balboas', 'usd', 'dollars', '$']);

/** What this message says of the thing, on top of what was known. `asked`: what she had just asked for. */
export function adIn(message: string, before: Ad = {}, asked?: AdSlot): Ad {
  const ad: Ad = { ...before };
  const pieces = message.split(BREAK).map((piece) => piece.trim()).filter(Boolean);
  const rest: string[] = [];
  // "¿Algo más?" is answered in their own words, whole.
  if (asked === 'more') return { ...ad, more: capital(message.trim()).slice(0, LONGEST_MORE) };
  let opened = asked !== undefined && asked !== 'what';
  for (const piece of pieces) {
    let raw = words(piece);
    const whole = raw.length;
    // "…, Masaya."
    const town = TOWNS.get(raw.map((word) => plain(word)).join(' '));
    if (town) { ad.place = town; continue; }
    let heard = raw.map(sound);
    const cut = (at: number, end: number) => { raw = [...raw.slice(0, at), ...raw.slice(end)]; heard = raw.map(sound); };
    if (firstOf(heard, RENTS) && !asked) ad.rent = true;
    const verb = asked && asked !== 'what' ? null : firstOf(heard, OPENERS);
    if (verb) cut(findWords(heard, 'tengo') === 0 ? verb.at : 0, verb.end);
    const story = opened ? null : firstOf(heard, STORY);
    if (story) cut(story.at, raw.length);

    const price = before.price !== undefined && asked !== 'price' ? null : priceOf(read(raw.join(' ')).quantities, asked === 'price');
    if (price) {
      ad.price = String(Math.round(price.value));
      const coin = coinOf(price);
      if (coin) ad.currency = coin;
      let [from, end] = [price.at, price.end];
      while (from > 0 && BEFORE_PRICE.has(plain(raw[from - 1]!))) from -= 1;
      while (end < raw.length && AFTER_PRICE.has(plain(raw[end]!))) end += 1;
      const per = PER.find((phrase) => phrase.split(' ').every((word, i) => plain(raw[end + i] ?? '') === word));
      if (per) { ad.per = raw.slice(end, end + per.split(' ').length).join(' ').toLowerCase(); end += per.split(' ').length; }
      cut(from, end);
    }
    for (const [condition, phrases] of CONDITIONS) {
      const found = firstOf(heard, phrases);
      if (!found) continue;
      const from = found.at - (['en', 'esta', 'estan', 'muy', 'es'].includes(plain(raw[found.at - 1] ?? '')) ? 1 : 0);
      // "Batería nueva" is of the battery, and "soy nuevo" of whoever writes.
      if ((opened && asked !== 'condition' && found.end - from < raw.length) || plain(raw[found.at - 1] ?? '') === 'soy') break;
      ad.condition = condition;
      cut(from, found.end);
      break;
    }
    const place = placeIn(raw, MATERIAL);
    const known = place && (TOWNS.get(plain(place.name)) ?? (countryIn(place.name) !== null || place.name[0] !== place.name[0]!.toLocaleLowerCase('es') ? place.name.split(' ').map((word, i) => (word.length > 3 || i === 0 ? capital(word) : word)).join(' ') : null));
    if (place && known) {
      ad.place = known;
      cut(place.from - (plain(raw[place.from - 1] ?? '') === 'estoy' ? 1 : 0), place.end);
    }
    if (ASKS.has(plain(raw[0] ?? '')) || (raw.length < whole && !trimmed(raw))) continue;
    const left = trimmed(raw);
    if (!left) continue;
    if (!opened && !(ad.what && asked === undefined)) {
      if (left.split(' ').every((word) => VAGUE.has(plain(word)))) continue;
      // They told something and did not name it: better to ask.
      if (!verb && asked === undefined && left.split(' ').length > LONGEST_NAMELESS) continue;
      // The first thing said is its name; the rest is about it.
      ad.what = capital(left.split(' ').slice(0, LONGEST_TITLE).join(' '));
      opened = true;
    } else if (left.split(' ').length > 1 || !DIGITS.test(left)) rest.push(piece);
  }
  if (rest.length && (asked === undefined || asked === 'what')) ad.more = capital([ad.more, ...rest].filter(Boolean).join(', ')).slice(0, LONGEST_MORE);
  return ad;
}

/** What to ask for next: one thing at a time, and never what was already said. */
export function lacksInAd(ad: Ad): AdSlot | null {
  if (!ad.what) return 'what';
  if (ad.price === undefined) return 'price';
  if (!ad.condition && hasCondition(ad)) return 'condition';
  return ad.more === undefined ? 'more' : null;
}
