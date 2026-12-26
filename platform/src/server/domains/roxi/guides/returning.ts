import { PAY_COUNTRIES, type PayCountry } from './pay';

/**
 * "Volví a mi país": the first day, week and month of whoever was deported or came back, and what they left there
 * (docs/roxi/RETURN.md). Every line was read on `RETURN_READ` in the pages listed beside it. What was not found is said, and
 * not made up. No database and no network: the page and Roxi use it, also on a telephone without signal.
 */
export const RETURN_READ = '2026-12-25';

/** `there`: what they left in the United States; the same for every country. */
export const RETURN_WHEN = ['today', 'week', 'month', 'there'] as const;
export type ReturnWhen = (typeof RETURN_WHEN)[number];
export type ReturnTopic = 'arrive' | 'money' | 'papers' | 'health' | 'school' | 'work' | 'things' | 'wages' | 'find' | 'back' | 'children';
export type ReturnStep = {
  when: ReturnWhen;
  topic: ReturnTopic;
  phones?: readonly string[];
  whatsapp?: { number: string; link: string };
  web?: string;
  /** The day after which what is said of it as news is no longer news. */
  knowUntil?: string;
  sources: readonly string[];
};

const ANP_SV = 'https://reentryillinois.net/wp-content/uploads/2026/06/ANP-26-En-Salvador.pdf';
const PRH = { phones: ['2411-2412'], whatsapp: { number: '4214-3566', link: 'https://wa.me/50242143566' } } as const;
const AGN_CAR = 'https://agn.gt/centro-de-atencion-y-registro-para-retornados-ha-atendido-a-mas-de-5-mil-personas';
const AGN_2025 = 'https://agn.gt/igm-brindo-un-retorno-digno-a-55-mil-181-personas-guatemaltecas-migrantes-en-2025';
const AGN_IGM = 'https://agn.gt/igm-brinda-atencion-con-nuevas-oportunidades-a-migrantes-retornados';
const GT_FLIGHTS = 'https://livinginguatemala.com/es/diaspora/vuelos-de-deportados-guatemala';
const GT_CHILDREN = 'https://livinginguatemala.com/es/diaspora/regresar-con-hijos-nacidos-eeuu';
const HN_HELP = 'https://tramiteshonduras.hn/migracion-pasaporte/hondurenos-deportados-eeuu';
const HN_ARRIVE = 'https://lapulpehn.com/apoyo-deportados';
const HN_GUIDE = 'https://sreci.gob.hn/wp-content/uploads/2026/10/GUIA-DE-RETORNO-SEGURO-A-HONDURAS_AGOSTO-2026-UNIFICADO.pdf';
const MX = 'https://tramitemexico.com/repatriacion';

const steps = {
  gt_centre: { when: 'today', topic: 'arrive', ...PRH, sources: ['https://dca.gob.gt/noticias-guatemala-diario-centro-america/mas-de-29-mil-retornados-recibieron-atencion-integral', 'https://agn.gt/plan-retorno-al-hogar-impulsa-reinsercion-laboral-de-connacionales'] },
  gt_dpi: { when: 'week', topic: 'papers', phones: ['1516'], sources: [AGN_IGM, GT_FLIGHTS] },
  gt_papers: { when: 'week', topic: 'papers', ...PRH, sources: [AGN_CAR, AGN_2025] },
  gt_work: { when: 'month', topic: 'work', ...PRH, sources: [AGN_IGM, AGN_2025] },
  gt_school: { when: 'month', topic: 'school', sources: [GT_CHILDREN] },

  hn_centre: { when: 'today', topic: 'arrive', sources: [HN_HELP, HN_ARRIVE] },
  hn_bonus: { when: 'week', topic: 'money', web: 'https://inm.gob.hn/', knowUntil: '2027-02-28', sources: ['https://elheraldo.hn/honduras/migracion-anuncia-apoyo-economico-compatriotas-retornados-HO32873884', 'https://proceso.hn/casm-pide-al-gobierno-cumplir-con-promesa-de-entregar-l2500-a-cada-deportado', HN_HELP] },
  hn_dni: { when: 'week', topic: 'papers', phones: ['2247-9898'], sources: ['https://tramiteshonduras.hn/identidad-registro-civil/reponer-dni-honduras', 'https://lapulpehn.com/recuperar-documentos-al-regresar'] },
  hn_work: { when: 'month', topic: 'work', web: 'https://empleate.gob.hn/', sources: [HN_HELP, HN_ARRIVE] },
  hn_school: { when: 'month', topic: 'school', sources: [HN_GUIDE] },
  hn_things: { when: 'month', topic: 'things', web: 'https://inm.gob.hn/', sources: [HN_ARRIVE, HN_GUIDE] },

  sv_centre: { when: 'today', topic: 'arrive', phones: ['2133-7900'], sources: ['https://documentos.me/sv/guias/deportado-a-el-salvador-que-papeles-necesita', 'https://gatoencerrado.news/2025/08/27/estas-instituciones-ofrecen-ayuda-a-migrantes-salvadorenos-retornados'] },
  sv_dui: { when: 'week', topic: 'papers', phones: ['2555-1900'], sources: ['https://hoysv.com/como-sacar-el-dui-el-salvador', 'https://diario1.com/nacionales/2026/07/dui-en-linea-lo-que-necesitas-saber-para-reponer-o-renovar-tu-documento', ANP_SV] },
  sv_start: { when: 'month', topic: 'work', phones: ['2133-7919', '2231-1088'], sources: ['https://rree.gob.sv/cancilleria-promueve-iniciativas-de-desarrollo-para-personas-en-situacion-de-movilidad-humana', 'https://rree.gob.sv/el-salvador-impulsa-la-reintegracion-de-personas-retornadas-con-un-instrumento-bajo-un-enfoque-de-desarrollo-humano'] },
  sv_records: { when: 'month', topic: 'papers', web: 'https://simple.sv/', sources: ['https://documentos.me/sv/guias/tarifario'] },

  mx_letter: { when: 'today', topic: 'papers', sources: ['https://www.gob.mx/inm/acciones-y-programas/programa-de-repatriacion-12469', MX] },
  mx_centre: { when: 'today', topic: 'money', phones: ['079'], sources: [MX, 'https://hoytamaulipas.net/notas/633159/Mexico-ofrece-2-mil-pesos-y-seguro-del-IMSS-a-connacionales-repatriados-de-EU.html'] },
  mx_late: { when: 'week', topic: 'money', phones: ['079'], sources: [MX] },
  mx_health: { when: 'week', topic: 'health', phones: ['079'], sources: [MX, 'https://mexicotramitacion.mx/inm-migracion/regreso-a-mexico-tras-deportacion'] },
  mx_curp: { when: 'week', topic: 'papers', sources: [MX] },
  mx_work: { when: 'month', topic: 'work', phones: ['079'], web: 'https://www.empleo.gob.mx/', sources: [MX] },
  mx_school: { when: 'month', topic: 'school', sources: ['https://www.gob.mx/cms/uploads/attachment/file/987391/GUIA-HP-2025.pdf'] },

  us_find: { when: 'there', topic: 'find', phones: ['1-888-351-4024'], web: 'https://locator.ice.gov/', sources: ['https://locator.ice.gov/odls/#/search'] },
  us_wages: { when: 'there', topic: 'wages', phones: ['1-866-487-9243'], web: 'https://webapps.dol.gov/wow/', sources: ['https://www.dol.gov/general/migrantworker/wages', 'https://blog.dol.gov/2022/08/29/celebrating-the-14th-annual-labor-rights-week', 'https://beta.dol.gov/policy-regulations/pay-benefits/wages-hours/flsa/workers-owed-wages'] },
  us_things: { when: 'there', topic: 'things', sources: ['https://www.ice.gov/doclib/detention-standards/2025/nds2025.pdf', 'https://newhorizonslegal.com/en/blog/what-to-know-about-recovering-personal-property-from-ice-detention', ANP_SV] },
  us_children: { when: 'there', topic: 'children', sources: [HN_GUIDE, GT_CHILDREN] },
  us_back: { when: 'there', topic: 'back', web: 'https://www.uscis.gov/es/i-212', sources: ['https://www.uscis.gov/sites/default/files/document/forms/i-212instr.pdf', 'https://www.uscis.gov/laws-and-policy/other-resources/unlawful-presence-and-inadmissibility'] },
} as const satisfies Record<string, ReturnStep>;

export type ReturnId = keyof typeof steps;
export const RETURN_STEPS: Record<ReturnId, ReturnStep> = steps;
export const RETURN_IDS = Object.keys(steps) as ReturnId[];

/** What was found of each country. `none`: it was looked for and there was nothing. `unread`: nobody has looked yet. */
export const RETURN_FOUND: Record<PayCountry, 'steps' | 'none' | 'unread'> = { ni: 'none', gt: 'steps', hn: 'steps', sv: 'steps', cr: 'unread', pa: 'unread', mx: 'steps' };
/** Those with something of their own go first. */
export const RETURN_COUNTRIES: readonly PayCountry[] = [...PAY_COUNTRIES].sort((a, b) => Number(RETURN_FOUND[a] === 'unread') - Number(RETURN_FOUND[b] === 'unread'));
/** Who said that some people look for those who have just arrived. */
export const RETURN_CARE_SOURCE = ANP_SV;

export const stepsIn = (country: string, when?: ReturnWhen): ReturnId[] => RETURN_IDS.filter((id) => (id.startsWith(`${country}_`) || RETURN_STEPS[id].when === 'there') && (!when || RETURN_STEPS[id].when === when));
export const stillNews = ({ knowUntil }: ReturnStep, now: Date): boolean => !knowUntil || now.toISOString().slice(0, 10) <= knowUntil;
