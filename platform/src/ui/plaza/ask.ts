/**
 * Where the one box of the home page leads (docs/LOOK.md): a thing goes to Mercadito's search, a trade to Servicios, a job to
 * Trabajo; whatever is said as a sentence goes to Roxi, who answers it. Nobody has to know first which district has what.
 *
 * Only words that mean one thing here are listed. Anything else that is short is a thing to look for: Mercadito's search has its
 * own words for things and forgives typing (docs/SEARCH.md), and it says so when there is nothing yet.
 */
import { isClosed } from '@/config/app-store';
import type { MessageKey } from '@/i18n';
import { EVERYDAY, type EverydayKey, type HouseKey } from './houses';

const plain = (text: string): string => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}?¿ ]/gu, ' ').replace(/\s+/g, ' ').trim();

/** Trades, by the kinds of help that Servicios has (config/services.ts). Each is the beginning of the word, so that "plomera" and "plomeros" are the same. */
const TRADES: ReadonlyArray<readonly [category: string, words: RegExp]> = [
  ['home_repairs', /^(plomer|fontaner|electricist|albanil|carpinter|cerrajer|pintor|soldador|techer|handyman|plumber|electrician|carpenter|locksmith|painter|bricklayer|welder)/],
  ['cleaning_garden', /^(jardiner|limpiador|lavander|gardener|cleaner|maid)/],
  ['vehicles', /^(mecanic|llanter|vulcanizador|mechanic)/],
  ['children_lessons', /^(niner|babysitter|nanny|tutor)/],
  ['legal_paperwork', /^(abogad|notari|lawyer|notary)/],
  ['beauty', /^(barber|peluquer|estilist|manicurist|maquillador|hairdresser)/],
  ['events', /^(fotograf|disc jockey|dj$|payaso|photographer|clown)/],
];

/** One word that has a page of its own. Read as whole words. */
const PLACES: ReadonlyArray<readonly [address: string, house: HouseKey, words: RegExp, keep?: 'q']> = [
  ['/bus', 'movilidad', /^(bus|buses|autobus|ruta|rutas)$/],
  ['/movilidad', 'movilidad', /^(taxi|taxis|viaje|viajes|ride|trip)$/],
  ['/yavayago', 'yavayago', /^(comida|delivery|domicilio|pizza|restaurante|restaurantes|food)$/],
  ['/animals', 'animals', /^(perro|perros|perra|gato|gatos|gata|cachorro|cachorros|mascota|mascotas|dog|dogs|cat|cats|pet|pets|puppy)$/],
  ['/salud', 'salud', /^(farmacia|farmacias|clinica|clinicas|doctor|doctora|medico|medica|dentista|hospital|hospitales|pharmacy|clinic|dentist)$/, 'q'],
  ['/hogar', 'hogar', /^(casa|casas|apartamento|apartamentos|cuarto|cuartos|habitacion|alquiler|alquileres|renta|house|houses|apartment|room|rooms|rent)$/, 'q'],
  ['/aprender', 'aprender', /^(clase|clases|curso|cursos|class|classes|course|courses)$/, 'q'],
  ['/community', 'community', /^(comunidad|voluntario|voluntarios|donacion|donaciones|volunteer)$/],
];
/** The name of one of the everyday tools, said by itself. */
const TOOLS: ReadonlyArray<readonly [tool: EverydayKey, words: RegExp]> = [
  ['papeles', /^(pdf|escanear|scan|scanner|escaner)( |$)/],
  ['estafa', /^(estafa|estafas|scam|scams)$/],
  ['precios', /^(precio|precios|price|prices|canasta basica)$/],
  ['turno', /^(turno|turnos|cita|citas|appointment|appointments)$/],
  ['lista', /^(lista|lista de compras|lista del super|shopping list)$/],
  ['cartas', /^(carta|cartas|recibo|recibos|contrato|contratos|letter|letters|receipt|receipts)$/],
  ['repaso', /^(examen|examenes|repasar|estudiar|exam|exams)$/],
  ['imagen', /^(imagen|imagenes|afiche|volante|flyer|poster)$/],
  ['felicita', /^(cumpleanos|feliz cumpleanos|birthday|happy birthday)$/],
  ['guias', /^(guia|guias|guide|guides)$/],
];
/** Said whole: what comes after the first word says which of them it is. "Comida para perro" is for Mercadito, and "comida a domicilio" is not. */
const PHRASES: ReadonlyArray<readonly [address: string, house: HouseKey, words: RegExp, keep?: 'q']> = [
  ['/yavayago', 'yavayago', /^(pedir comida|comida (a domicilio|rapida|hecha|preparada)|(servicio |pedir )a domicilio|food delivery)$/],
  ['/hogar', 'hogar', /^(casas?|cuartos?|apartamentos?|habitacion(es)?) (en|de|para) (alquiler|alquilar|renta|rentar)$/, 'q'],
  ['/hogar', 'hogar', /^(house|room|apartment)s? (for|to) rent$/, 'q'],
  ['/aprender', 'aprender', /^(clases?|cursos?) de \S+$/, 'q'],
  ['/movilidad', 'movilidad', /^(taxi|viaje|raid|aventon|jalon) (a|al|para|hasta) \S+$/],
  ['/salud', 'salud', /^(salud|(centro|puesto)s? de salud|health (center|centre|post))$/],
  ['/animals', 'animals', /^(adoptar|adopt|adopcion|adoption)( \S+){0,2}$/],
  ['/sanctuary', 'sanctuary', /^(iglesias?|misas?|oracion(es)?|rezar|orar|capilla|santuario|church|mass|prayers?|pray)( \S+){0,2}$/],
];
/** What is done with Yavaya itself, which is in nobody's house: its page, and the name it goes by. */
const PAGES: ReadonlyArray<readonly [address: string, name: MessageKey, words: RegExp]> = [
  ['/publicar', 'ciudad.publish.title', /^(como )?(publicar|publico|anunciar|anunciarme|(poner|subir|hacer|pongo|subo) (un )?anuncio|how (do i|to) post|post an ad)$/],
  ['/account/delete', 'account.delete.title', /^(como )?(borrar|eliminar|cerrar|cancelar|borro|elimino|cierro|cancelo|delete|close) (mi |la |my )?(cuenta|account)$/],
];
const JOB = /^(trabajo|trabajos|empleo|empleos|chamba|chambas|vacante|vacantes|job|jobs|work)$/;
/** "Busco un…", "ocupo una…": what is left is what they want. "Necesito" is not here: with a trade it is taken off too, but "necesito dinero" is for Roxi. */
const LOOKING = /^(?:busco|buscar|ocupo|compro|comprar|looking for|buy|find) (?:(?:un|una|unos|unas|el|la|los|las|a|an|the|some) )?/;
const NEED = /^(?:necesito|quiero|i need|i want) (?:(?:un|una|unos|unas|el|la|a|an|the) )?/;
/** Said by itself it is not a thing: somebody in need, or greeting, is answered. */
const FOR_HER = /^(ayuda|auxilio|hola|buenas|dinero|plata|prestamo|deuda|deudas|deportado|deportada|estafa|roxi|gracias|emergencia|policia|ambulancia|help|hello|hi|money|loan|debt|scam|police|emergency)( |$)/;
/** Longer than this, it is a sentence. */
const A_FEW = 3;

const mercadito = (text: string): string => `/mercadito?q=${encodeURIComponent(text.slice(0, 80))}`;
/** Her page reads what is after `#di=`: it never reaches a server log. */
const roxi = (text: string): string => `/roxi/chat#di=${encodeURIComponent(text.slice(0, 300))}`;

/** What is left of it without "busco un" and "necesito una". */
const wantedIn = (words: string): string => words.replace(NEED, '').replace(LOOKING, '');
const isShort = (said: string, wanted: string): boolean => wanted.split(' ').length <= A_FEW && !/[?¿]/.test(said);

/**
 * What has a page of its own, and whose house it is: a trade, a job, a bus, a lost dog. Null for a thing to look for, and for a
 * sentence. `trade`: which kind of help of Servicios. `tool`: one of the everyday tools, which are in nobody's house.
 */
export type Door = { href: string; house?: HouseKey; trade?: string; tool?: EverydayKey; /** The name of a page that is none of those. */ name?: MessageKey };
export function doorOf(said: string): Door | null {
  const wanted = wantedIn(plain(said));
  const page = PAGES.find(([, , is]) => is.test(wanted.replace(/[?¿]/g, '').trim()));
  if (page) return { href: page[0], name: page[1] };
  if (!wanted || !isShort(said, wanted)) return null;
  const all = wanted.split(' ');
  const first = all[0] ?? '';
  const trade = TRADES.find(([, starts]) => starts.test(wanted));
  if (trade) return { href: `/services?cat=${trade[0]}`, house: 'services', trade: trade[0] };
  if (JOB.test(first)) { const what = all.slice(1).filter((word) => !/^(de|como|as|in|en)$/.test(word)).join(' '); return { href: what ? `/work?q=${encodeURIComponent(what)}` : '/work', house: 'work' }; }
  const tool = TOOLS.find(([, is]) => is.test(wanted));
  if (tool) return { href: EVERYDAY.find(({ key }) => key === tool[0])!.href, tool: tool[0] };
  const phrase = PHRASES.find(([, , is]) => is.test(wanted));
  if (phrase) return { href: phrase[3] ? `${phrase[0]}?q=${encodeURIComponent(wanted)}` : phrase[0], house: phrase[1] };
  const place = PLACES.find(([, , is]) => is.test(first) && (wanted === first || (first !== 'casa' && first !== 'house')));
  // The finder of buses knows Managua. "Bus a Masaya" is a trip between towns.
  if (place?.[0] === '/bus' && all.length > 1) return { href: '/movilidad', house: 'movilidad' };
  return place && all.length <= 2 ? { href: place[3] ? `${place[0]}?q=${encodeURIComponent(wanted)}` : place[0], house: place[1] } : null;
}

/** Somebody is wanted for what they do, and not by the name of a trade: "alguien que me limpie la casa". Which kind of help of Servicios it is. */
const DEEDS: ReadonlyArray<readonly [category: string, words: RegExp]> = [
  ['children_lessons', /\b(cuid(e|en|ar)|watch|look after) (a )?(mis?|los|las|un|una|el|la|my|the)? ?(hij|nin|bebe|kid|child|baby)/],
  ['health_care', /\b(cuid(e|en|ar)|look after|take care of) (a )?(mis?|un|una|el|la|my|the)? ?(mama|papa|abuel|suegr|adult|enferm|mother|father|grand)/],
  ['cleaning_garden', /\b(limpi(e|en|ar)|lav(e|en|ar)|planch(e|en|ar)|barr(a|an|er)|clean|iron) (me )?(la|el|mi|los|las|my|the)? ?(casa|ropa|patio|cuarto|house|home|clothes|yard)/],
];
/** They look for somebody. "Cómo limpiar la casa" looks for nobody. */
const SOMEBODY = /\b(alguien|persona|muchacha|muchacho|senora|senor|quien|somebody|someone|person)\b/;
export function helpOf(said: string): string | null {
  const words = plain(said);
  return SOMEBODY.test(words) ? DEEDS.find(([, does]) => does.test(words))?.[0] ?? null : null;
}

/** The door for something in the middle of a sentence that nobody understood whole: "¿dónde queda el centro de salud más cercano?". */
export function doorWithin(said: string): Door | null {
  const words = plain(said).replace(/[?¿]/g, '').split(' ').filter(Boolean);
  for (let many = A_FEW; many > 0; many -= 1) for (let at = 0; at + many <= words.length; at += 1) { const door = doorOf(words.slice(at, at + many).join(' ')); if (door) return door; }
  return null;
}

export function whereTo(said: string, { talk }: { /** Not in Google Play's app, where her pages do not exist (config/app-store.ts). */ talk: boolean }): string {
  const text = said.replace(/\s+/g, ' ').trim();
  const words = plain(text);
  if (!words.replace(/[?¿]/g, '')) return '/';
  const wanted = wantedIn(words);
  const few = isShort(text, wanted);
  const door = doorOf(text);
  // Her tools are pages of hers: they do not exist where she does not.
  if (door && (talk || !door.tool || !isClosed(door.href))) return door.href;
  if (!talk) return mercadito(LOOKING.test(words) || NEED.test(words) ? wanted : text);
  if (FOR_HER.test(wanted) || !few || NEED.test(words)) return roxi(text);
  return mercadito(LOOKING.test(words) ? wanted : text);
}
