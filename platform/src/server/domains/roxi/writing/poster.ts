import type { PosterKind } from '@/config/poster';
import { plain } from '../guides/listen';
import { adIn, refused } from './ad';
import { capital, firstOf, words } from './text';

/**
 * "Hazme un cartel para vender nacatamales a 80 córdobas", "necesito un letrero que diga cerrado por hoy"
 * (docs/roxi/POSTER.md): what the picture is for, and what they already said of it. She opens the page with it written; the
 * photo, the colour and the button are theirs.
 */
export type PosterOrder = { kind: PosterKind; title: string; price?: string; currency?: string };

/** "Publicidad" is not here: whoever needs it is told what Yavaya does for a business (plans.ts). */
const THING = ['imagen', 'imagenes', 'afiche', 'afiches', 'cartel', 'carteles', 'cartelito', 'letrero', 'rotulo', 'flyer', 'flyers', 'flayer', 'volante', 'volantes', 'banner', 'poster', 'arte', 'diseno', 'picture', 'sign', 'leaflet', 'image'];
/** One of these alone is about pictures and nothing else. The others can be many things. */
const PLAINLY = new Set(['afiche', 'afiches', 'cartel', 'carteles', 'cartelito', 'letrero', 'rotulo', 'flyer', 'flyers', 'flayer', 'volante', 'volantes', 'banner', 'poster', 'leaflet', 'sign']);
/** They ask for it to be made. */
const MAKE = ['haz', 'hazme', 'haceme', 'hagame', 'hacer', 'hacerme', 'haces', 'hacen', 'hagamos', 'me haces', 'me hace', 'crea', 'crear', 'creame', 'crearme', 'disena', 'disename', 'disenar', 'genera', 'generame', 'generar', 'prepara', 'preparame', 'preparar', 'necesito', 'necesitamos', 'ocupo', 'quiero', 'queremos', 'quisiera', 'ayudame con', 'ayudame a hacer', 'make', 'make me', 'create', 'design', 'i need', 'i want'];
/** What it is to be about, for the words that can be many things: "quiero una imagen de la Virgen" is not this. */
const ABOUT = ['vender', 'venta', 'vendo', 'vendemos', 'negocio', 'pulperia', 'tienda', 'comedor', 'promocion', 'oferta', 'ofrecer', 'anunciar', 'publicar', 'facebook', 'whatsapp', 'instagram', 'estado', 'estados', 'invitar', 'invitacion', 'evento', 'aviso', 'cerrado', 'abierto', 'menu', 'precios', 'servicio', 'servicios', 'que diga', 'sell', 'business', 'shop', 'post', 'sale', 'that says'];
/** Something else of ours, or nothing of hers: a lost animal has its own notice, a letter its own paper, and a sign can be for sale. */
const NOT_IT = ['perdio', 'perdida', 'perdido', 'se perdio', 'extraviado', 'extraviada', 'desaparecida', 'desaparecido', 'lost', 'missing', 'busco un', 'compro', 'vendo carteles', 'vendo rotulos', 'vendo afiches', 'cuanto cuesta', 'cuanto vale', 'cuanto cobran', 'imprimir', 'vi un', 'vi una', 'lee', 'leeme', 'que dice', 'video', 'videito', 'carta', 'recibo', 'factura', 'contrato', 'recuerdame', 'recordame', 'logo', 'tatuaje'];

const KINDS: ReadonlyArray<readonly [PosterKind, readonly string[]]> = [
  ['notice', ['cerrado', 'cerrada', 'cerramos', 'abierto', 'abierta', 'aviso', 'no hay', 'prohibido', 'se necesita', 'closed', 'open', 'notice']],
  ['menu', ['menu', 'lista de precios', 'mis precios', 'los precios', 'price list', 'prices']],
  ['event', ['fiesta', 'evento', 'kermes', 'invitar', 'invitacion', 'inauguracion', 'concierto', 'bingo', 'actividad', 'reunion', 'misa', 'culto', 'torneo', 'party', 'event']],
  ['service', ['servicio', 'servicios', 'reparo', 'arreglo', 'clases', 'cortes de pelo', 'corte de pelo', 'unas', 'fletes', 'mudanzas', 'limpieza', 'costura', 'fontaneria', 'electricista', 'mecanico', 'peluqueria', 'barberia', 'service', 'lessons', 'repairs']],
];
/** Right before what goes in large letters, in their own words. */
const SAYS = ['que diga que', 'que diga', 'que dice', 'que ponga', 'con el texto', 'con las palabras', 'that says', 'saying'];
/** What there is between the order and the thing. */
const LEAD = new Set(['para', 'de', 'del', 'mi', 'mis', 'un', 'una', 'unos', 'unas', 'el', 'la', 'los', 'las', 'que', 'con', 'vender', 'vendo', 'venta', 'ventas', 'anunciar', 'ofrecer', 'publicar', 'promocionar', 'promocion', 'negocio', 'for', 'my', 'the', 'a', 'to', 'sell', 'selling', 'sale', 'of', 'servicio', 'servicios', 'favor', 'por', 'bonita', 'bonito', 'invitar', 'invitacion', 'al', 'evento', 'aviso', 'nuestro', 'nuestra', 'about', 'some']);
/** Where the thing ends: what follows says where it goes, and not what it is. */
const END = ['para whatsapp', 'para el whatsapp', 'para facebook', 'para el facebook', 'para instagram', 'para mi estado', 'para el estado', 'para estados', 'para publicar', 'para poner', 'para pegar', 'para mis clientes', 'para compartir', 'en whatsapp', 'en facebook', 'por favor', 'porfa', 'for whatsapp', 'for facebook', 'for my status', 'please', 'gracias', 'roxi'];
const VAGUE = new Set(['negocio', 'pulperia', 'tienda', 'venta', 'ventas', 'cosas', 'productos', 'producto', 'algo', 'eso', 'esto', 'whatsapp', 'facebook', 'instagram', 'estado', 'estados', 'redes', 'business', 'shop', 'things', 'menu', 'precios', 'lista', 'aviso', 'imprimir', 'clientes', 'publicar', 'fiesta', 'evento', 'comedor', 'comida', 'servicio', 'servicios']);
const LONGEST = 8;
const ARTICLES = new Set(['un', 'una', 'a']);
const SHORT = 7;

export function posterIn(text: string): PosterOrder | null {
  const raw = words(text);
  const said = raw.map((word) => plain(word));
  const has = (all: readonly string[]) => firstOf(said, all) !== null;
  const thing = said.findIndex((word) => THING.includes(word));
  if (thing < 0 || has(NOT_IT) || refused(text)) return null;
  const plainly = PLAINLY.has(said[thing]!);
  // "Un cartel de cerrado": nobody says it but to ask for it.
  if (!has(MAKE) && !(plainly && thing === 1 && ARTICLES.has(said[0]!) && said.length <= SHORT)) return null;
  // "Hazme una imagen", and nothing else.
  if (!plainly && !has(ABOUT) && !(thing === said.length - 1 && said.length <= SHORT)) return null;
  const kind = KINDS.find(([, ways]) => has(ways))?.[0] ?? 'sell';

  // "Que diga CERRADO POR HOY": their own words, whole.
  const says = firstOf(said, SAYS);
  let from = says ? says.end : thing + 1;
  const end = END.map((phrase) => firstOf(said.slice(from), [phrase])).filter((one) => one !== null).reduce((first, { at }) => Math.min(first, from + at), said.length);
  if (says) return { kind: kind === 'sell' ? 'notice' : kind, title: capital(raw.slice(from, end).join(' ')) };
  while (from < end && LEAD.has(said[from]!)) from += 1;
  if (from >= end) return { kind, title: '' };
  // The price and the town are taken out by the same part that writes the ads.
  const { what = '', price, currency } = adIn(`vendo ${raw.slice(from, end).join(' ')}`);
  const name = what.split(' ').slice(0, LONGEST);
  const title = name.every((word) => VAGUE.has(plain(word))) ? '' : capital(name.join(' '));
  return { kind, title, ...(price ? { price } : {}), ...(currency ? { currency } : {}) };
}
