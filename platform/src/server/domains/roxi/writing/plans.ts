import { plain } from '../guides/listen';
import { firstOf, words } from './text';

/**
 * "¿Qué es el plan fundador?", "quiero que me hagan la página de mi negocio", "¿cómo promociono mi pulpería?" (docs/PLANS-BUSINESS.md).
 * She says both ways: the free one, and the one that is done for them. A "plan de negocios" is a document, and not this.
 */
const NAMES = ['plan fundador', 'plan de fundador', 'plan de fundadores', 'negocio fundador', 'negocios fundadores', 'plan para negocios', 'planes para negocios', 'plan para negocio', 'plan para mi negocio', 'planes para mi negocio', 'plan de yavaya para negocios', '30 dias gratis', 'treinta dias gratis', 'founder plan', 'founding business', 'plan for my business', 'plans for businesses', 'plan for businesses', '30 days free', 'thirty days free'];
const SHOP = ['mi negocio', 'mi pulperia', 'mi tienda', 'mi puesto', 'mi salon', 'mi barberia', 'mi comedor', 'mi taller', 'mi restaurante', 'mi venta', 'mi emprendimiento', 'nuestro negocio', 'un negocio', 'negocios', 'my business', 'my shop', 'my store'];
const KNOWN = ['promocionar', 'promociono', 'promociona', 'promocionan', 'promocionen', 'publicitar', 'anunciar', 'anuncio', 'anuncian', 'dar a conocer', 'doy a conocer', 'dar a conocer mejor', 'publicidad', 'promocion', 'advertise', 'promote', 'advertising', 'marketing', 'mercadeo'];
const FOR_ME = ['me hagan', 'me hacen', 'me haga', 'me pueden hacer', 'pueden hacerme', 'hacerme', 'ustedes hacen', 'me ayudan con', 'you make', 'make me', 'do you do'];
const THINGS = ['pagina', 'paginas', 'publicidad', 'video', 'videos', 'imagenes', 'fotos', 'redes', 'facebook', 'page', 'images', 'photos', 'website'];

export function planIn(text: string): boolean {
  const said = words(text).map((word) => plain(word));
  const has = (phrases: readonly string[]) => firstOf(said, phrases) !== null;
  if (has(NAMES)) return true;
  return has(SHOP) && (has(KNOWN) || (has(FOR_ME) && has(THINGS)));
}
