import type { PayCountry } from './pay';

/**
 * What a government gives to whoever asks for it, by country (docs/roxi/AID.md). Every line was read on `AID_READ` in the
 * pages listed beside it; what could not be confirmed is not here, and she says so. Nobody is told that they will get it:
 * they are told that it exists, what it asks for and where to ask, and that asking costs nothing. No database and no
 * network: the page and Roxi use it, also on a telephone without signal.
 */
export const AID_READ = '2026-12-25';

/** Who needs it. One question and no more: what else it takes is said, and nobody has to tell us how poor they are. */
export const AID_FOR = ['old', 'baby', 'school', 'study', 'disability', 'home', 'food'] as const;
export type AidFor = (typeof AID_FOR)[number];
export const isAidFor = (value: unknown): value is AidFor => (AID_FOR as readonly unknown[]).includes(value);

/**
 * How one gets in. `always`: it is asked for on any day. `dates`: only when they open the register. `chosen`: they choose
 * the homes, and there is no form. `ask`: nothing says whether they take new people. `given`: the school gives it to all.
 */
export type AidDoor = 'always' | 'dates' | 'chosen' | 'ask' | 'given';
export type AidEach = 'month' | 'two_months' | 'year' | 'once' | 'time';
export type Aid = {
  for: readonly AidFor[];
  /** The ages that it asks for, of the person who receives it. */
  from?: number;
  to?: number;
  /** None when it is not money, or when it depends on each home. `upTo`: it goes from one to the other. */
  gives?: { amount: number; upTo?: number; currency: string; each: AidEach };
  door: AidDoor;
  /** The day after which what is said of it before going is no longer news: a date that passed, a register that opened. */
  knowUntil?: string;
  phone?: string;
  extension?: string;
  whatsapp?: { number: string; link: string };
  web?: string;
  sources: readonly string[];
};

const MIDES_PA = 'https://www.mides.gob.pa/ptmc/';
const BIENESTAR = 'https://www.programasparaelbienestar.gob.mx/';
const BIENESTAR_LIST = 'https://datos-publicos.mx/guias/programas-bienestar-listado-completo';
const SEDESOL_BONUS = 'https://radiohrn.hn/como-consultar-si-soy-beneficiario-del-bono-solidario-en-honduras-2026-12-24';

const aids = {
  ni_pension: {
    for: ['old'], from: 60, gives: { amount: 1910, upTo: 3656, currency: 'NIO', each: 'month' }, door: 'always',
    sources: ['https://leyesdenicaragua.com/codigos/reglamento-inss/articulo-56', 'https://inss-princ.inss.gob.ni/index.php/sergurosinss-2/5-seguro-de-invalidez-vejez-y-muerte-ivm', 'https://delepesoasuspesos.com/finanzas-personales/17471-pension-reducida-nicaragua'],
  },
  ni_fares: { for: ['old'], from: 60, door: 'always', sources: ['https://radiolaprimerisima.com/2026/12/22/rosario-y-daniel-dignifican-la-vida-de-nuestros-adultos-mayores'] },
  ni_school: { for: ['school'], door: 'given', sources: ['https://canal6.com.ni/2027-los-programas-sociales-seguiran-siendo-prioridad-en-nicaragua'] },
  ni_home: {
    for: ['home'], from: 21, gives: { amount: 2000, upTo: 3500, currency: 'USD', each: 'once' }, door: 'always',
    sources: ['https://nuevaya.com.ni/destacadas/gobierno-sandinista-garantiza-bonos-aplicables-a-las-primas-de-viviendas-con-valor-de-30-mil-40-mil-dolares', 'https://canal4.com.ni/en-nicaragua-el-sueno-de-una-vivienda-propia-es-una-realidad'],
  },
  ni_home_town: { for: ['home'], gives: { amount: 1500, upTo: 2500, currency: 'USD', each: 'once' }, door: 'ask', sources: ['https://elcuervonica.com/noticias/2026/08/19/como-pueden-las-familias-nicaraguenses-acceder-a-una-vivienda-propia'] },

  gt_old: {
    for: ['old'], from: 65, gives: { amount: 500, currency: 'GTQ', each: 'month' }, door: 'always', phone: '2422-2500', extension: '9331',
    sources: ['https://tramites.gob.gt/servicio/1919', 'https://www.prensalibre.com/economia/adultos-mayores-pueden-recibir-q500-mensuales-quienes-pueden-inscribirse-al-pam-y-cuales-son-los-requisitos/'],
  },
  gt_baby: { for: ['baby'], gives: { amount: 500, currency: 'GTQ', each: 'time' }, door: 'chosen', phone: '2300-5400', web: 'https://snis.mides.gob.gt/consulta-rub/', sources: ['https://snis.mides.gob.gt/bono-social-salud', 'https://mides.gob.gt/bono-social/'] },
  gt_school: { for: ['school'], gives: { amount: 500, currency: 'GTQ', each: 'time' }, door: 'chosen', phone: '2300-5400', web: 'https://snis.mides.gob.gt/consulta-rub/', sources: ['https://snis.mides.gob.gt/bono-social-educacion/', 'https://mides.gob.gt/bono-social/'] },
  gt_food: { for: ['food', 'disability'], gives: { amount: 325, currency: 'GTQ', each: 'time' }, door: 'chosen', phone: '2300-5400', sources: ['https://mides.gob.gt/bolsa-social/', 'https://guate365.org/tramites-guatemala/bolsa-social-tarjeta-mides-q325/'] },

  sv_old: { for: ['old'], from: 70, gives: { amount: 50, currency: 'USD', each: 'month' }, door: 'ask', sources: ['https://diarioelsalvador.com/depais/el-inabve-y-la-alcaldia-de-santa-ana-centro-firman-convenio/875179', 'https://issa.int/sites/default/files/documents/2026-09/El%20Salvador_0.pdf'] },
  sv_school: { for: ['school', 'study'], door: 'given', knowUntil: '2027-02-28', sources: ['https://elsalvador.com/noticias/nacional/educacion-paquetes-escolares-personalizados-karla-trigueros/1310444/2026', 'https://eldiariodehoy.com/noticias/nacionales/educacion-destinara-134-millones-a-paquetes-escolares-en-2027-dentro-de-un-presupuesto-que-crecera-60/100689/2026'] },
  sv_gas: {
    for: ['food'], gives: { amount: 8.04, currency: 'USD', each: 'month' }, door: 'always', phone: '2237-3333', whatsapp: { number: '7072-2484', link: 'https://wa.me/50370722484' },
    sources: ['https://www.elsalvador.com/dinero-y-negocios/finanzas-personales/subsidio-gas-propano-el-salvador/1298012/2026/', 'https://diarioelsalvador.com/dedinero/los-precios-del-gas-licuado-disminuiran-en-diciembre-en-el-salvador/882376'],
  },

  hn_old: { for: ['old'], gives: { amount: 2000, currency: 'HNL', each: 'once' }, door: 'chosen', knowUntil: '2027-01-31', phone: '136', web: 'https://sedesol.gob.hn', sources: [SEDESOL_BONUS, 'https://oncenoticias.hn/nacionales/bono-del-adulto-mayor-de-sedesol-a-quienes-se-entregara-y-que-se-tiene-que-presentar', 'https://tramiteshonduras.hn/bonos-ayudas-sociales/bono-navideno-honduras'] },
  hn_home: { for: ['food', 'baby', 'disability'], gives: { amount: 4000, currency: 'HNL', each: 'once' }, door: 'chosen', phone: '136', web: 'https://sedesol.gob.hn', sources: [SEDESOL_BONUS, 'https://dnh.gob.hn/diario/alimentacion-escolar-atencion-a-adultos-mayores-y-programa-de-becas-son-aspectos-prioritarios-para-el-gobierno'] },
  hn_school: { for: ['school'], door: 'given', sources: ['https://dnh.gob.hn/diario/alimentacion-escolar-atencion-a-adultos-mayores-y-programa-de-becas-son-aspectos-prioritarios-para-el-gobierno'] },
  hn_study: { for: ['study'], from: 17, to: 40, gives: { amount: 4000, currency: 'HNL', each: 'month' }, door: 'dates', knowUntil: '2027-03-31', phone: '2242-7981', extension: '11101', web: 'https://sedesol.gob.hn/becas', sources: ['https://sedesol.gob.hn/articulo-infromativo', 'https://tramiteshonduras.hn/bonos-ayudas-sociales/bono-estudiantil-honduras/'] },

  cr_old: { for: ['old'], from: 65, gives: { amount: 82000, currency: 'CRC', each: 'month' }, door: 'always', sources: ['https://elperiodicocr.com/proyecto-busca-que-el-ministerio-de-trabajo-administre-las-pensiones-no-contributivas-de-la-ccss', 'https://crhoy.com/nacionales/ccss-no-puede-dejar-de-resolver-sobre-pensiones-no-contributivas-alegando-falta-de-presupuesto/'] },
  cr_disability: { for: ['disability'], gives: { amount: 82000, currency: 'CRC', each: 'month' }, door: 'always', sources: ['https://elperiodicocr.com/proyecto-busca-que-el-ministerio-de-trabajo-administre-las-pensiones-no-contributivas-de-la-ccss', 'https://crhoy.com/nacionales/ccss-no-puede-dejar-de-resolver-sobre-pensiones-no-contributivas-alegando-falta-de-presupuesto/'] },
  cr_school: { for: ['school', 'study'], gives: { amount: 18000, upTo: 40000, currency: 'CRC', each: 'month' }, door: 'always', phone: '800-000-4627', web: 'https://www.imas.go.cr', sources: ['https://teletica.com/calle-7/alcanza-la-beca-avancemos-gastos-estudiantiles-consumen-gran-parte-del-subsidio-mensual_412184', 'https://imas.go.cr/oficinas-centrales'] },
  cr_home: { for: ['home'], door: 'always', web: 'https://www.banhvi.fi.cr', sources: ['https://banhvi.fi.cr/sala_prensa/comunicados/2026/02Presupuesto2026.pdf'] },
  cr_family: { for: ['food', 'baby'], door: 'always', phone: '800-000-4627', web: 'https://www.imas.go.cr', sources: ['https://www.imas.go.cr/es/beneficios', 'https://imas.go.cr/oficinas-centrales'] },

  pa_old: { for: ['old'], from: 65, gives: { amount: 120, currency: 'USD', each: 'month' }, door: 'always', web: 'https://www.mides.gob.pa', sources: ['https://www.mides.gob.pa/ptmc/p-120-a-los-65/', 'https://mides.gob.pa/2026/04/25/mides-inicia-jornada-nacional-para-verificar-elegibilidad-de-9-mil-aspirantes-a-los-programas-sociales-120-a-los-65-red-de-oportunidad-angel-guardian-y-senapan'] },
  pa_family: { for: ['school', 'baby'], gives: { amount: 50, currency: 'USD', each: 'month' }, door: 'always', web: 'https://www.mides.gob.pa', sources: [MIDES_PA] },
  pa_disability: { for: ['disability'], gives: { amount: 80, currency: 'USD', each: 'month' }, door: 'always', web: 'https://www.mides.gob.pa', sources: [MIDES_PA] },
  pa_food: { for: ['food'], gives: { amount: 50, currency: 'USD', each: 'month' }, door: 'always', web: 'https://www.mides.gob.pa', sources: [MIDES_PA] },

  mx_old: { for: ['old'], from: 65, gives: { amount: 6400, currency: 'MXN', each: 'two_months' }, door: 'dates', phone: '800 639 4264', web: BIENESTAR, sources: [`${BIENESTAR}programas/adultos-mayores/pension-para-personas-adultas-mayores/`] },
  mx_women: { for: ['old'], from: 60, to: 64, gives: { amount: 3100, currency: 'MXN', each: 'two_months' }, door: 'dates', phone: '800 639 4264', web: BIENESTAR, sources: [`${BIENESTAR}programas/mujeres/pension-mujeres-bienestar/`] },
  mx_disability: { for: ['disability'], gives: { amount: 3300, currency: 'MXN', each: 'two_months' }, door: 'dates', phone: '800 639 4264', web: BIENESTAR, sources: [`${BIENESTAR}programas/personas-con-discapacidad/pension-para-personas-con-discapacidad/`] },
  mx_baby: { for: ['baby'], gives: { amount: 1650, currency: 'MXN', each: 'two_months' }, door: 'dates', phone: '800 639 4264', web: BIENESTAR, sources: [BIENESTAR, BIENESTAR_LIST] },
  mx_primary: { for: ['school'], gives: { amount: 2500, currency: 'MXN', each: 'year' }, door: 'dates', phone: '55 1162 0300', web: 'https://www.becaritacetina.gob.mx', sources: [`${BIENESTAR}noticias-y-comunicados/noticia/beca-rita-cetina-del-26-de-octubre-al-6-de-noviembre-nuevo-registro-para-primaria-y-secundaria/`] },
  mx_secondary: { for: ['school'], gives: { amount: 1900, currency: 'MXN', each: 'two_months' }, door: 'dates', phone: '55 1162 0300', web: 'https://www.becaritacetina.gob.mx', sources: [`${BIENESTAR}noticias-y-comunicados/noticia/beca-rita-cetina-del-26-de-octubre-al-6-de-noviembre-nuevo-registro-para-primaria-y-secundaria/`] },
  mx_study: { for: ['study'], gives: { amount: 1900, upTo: 5800, currency: 'MXN', each: 'two_months' }, door: 'dates', phone: '55 1162 0300', web: BIENESTAR, sources: [BIENESTAR_LIST, 'https://quinto-poder.mx/bienestar/2026/12/01/programas-del-bienestar-que-apoyos-abriran-registro-en-diciembre-de-2026-y-cuales-pagaran--73810.html'] },
  mx_work: { for: ['study'], from: 18, to: 29, gives: { amount: 9582, currency: 'MXN', each: 'month' }, door: 'dates', knowUntil: '2027-02-28', phone: '079', web: 'https://jovenesconstruyendoelfuturo.stps.gob.mx', sources: [`${BIENESTAR}programas/jovenes/jovenes-construyendo-el-futuro/`, BIENESTAR_LIST] },
} satisfies Record<`${PayCountry}_${string}`, Aid>;

export type AidId = keyof typeof aids;
export const AIDS: Readonly<Record<AidId, Aid>> = aids;
export const AID_IDS = Object.keys(aids) as AidId[];

export const isNews = ({ knowUntil }: Aid, now: Date): boolean => !knowUntil || now.toISOString().slice(0, 10) <= knowUntil;
/** What there is for them in their country, in the order of this file. */
export const aidsIn = (country: string, who?: AidFor): AidId[] => AID_IDS.filter((id) => id.startsWith(`${country}_`) && (!who || AIDS[id].for.includes(who)));
/** `early`: how many years are missing. `late`: it was until an age that they already passed. Null when nobody said an age or it does not matter. */
export function ageFits({ from, to }: Aid, age: number | undefined): 'yes' | { early: number } | 'late' | null {
  if (age === undefined || (from === undefined && to === undefined)) return null;
  if (from !== undefined && age < from) return { early: from - age };
  return to !== undefined && age > to ? 'late' : 'yes';
}
