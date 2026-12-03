import type { DistrictId } from '../design/tokens.ts';

/**
 * What the Aether interface says about each district, as data (tested in
 * design.test.ts). Every word comes from what the platform really offers:
 * topics are drawn from each district's own subdistricts and pages, sections
 * are real website pages (verified paths in platform/src/app), and a publish
 * form is listed only where the website has one. Nothing here is a count, a
 * price or a listing.
 */

/** The subtitle line under a district's title, joined with " • ". */
export const TOPICS: Record<DistrictId, readonly string[]> = {
  mercadito: ['Compra', 'Venta', 'Cerca de ti'],
  yavayago: ['Viajes', 'Envíos', 'Mandados'],
  services: ['Oficios', 'Reparaciones', 'Profesionales'],
  work: ['Empleos', 'Pago visible', 'Postulaciones'],
  community: ['Ayuda local', 'Apoyo', 'Oración'],
  sanctuary: ['Iglesias', 'Palabra del día', 'Una vela'],
  animals: ['Adopción', 'Rescate', 'Perdidos'],
  hogar: ['Alquiler', 'Venta', 'Mudanzas'],
  movilidad: ['Vehículos', 'Transporte', 'Talleres'],
  salud: ['Clínicas', 'Farmacias', 'Bienestar'],
  aprender: ['Cursos', 'Tutorías', 'Becas'],
  negocios: ['Proveedores', 'Mayoreo', 'Locales'],
  campo: ['Cosechas', 'Ganado', 'Insumos'],
  barrio: ['Avisos', 'Cortes de agua y luz', 'Eventos'],
  diaspora: ['Arreglos', 'Mandados', 'Cuidado de mayores'],
};

export const TOPIC_SEPARATOR = ' • ';
export const topicLine = (id: DistrictId): string => TOPICS[id].join(TOPIC_SEPARATOR);

export type Section = { label: string; path: string };

/** A board district's subdistrict opens as `/<district>?sub=<key>` (platform/src/app/<district>/page.tsx). */
const board = (district: DistrictId, subs: readonly (readonly [string, string])[]): Section[] =>
  subs.map(([key, label]) => ({ label, path: `/${district}?sub=${key}` }));

/** The district's real places on the website, in the website's own order and words. */
export const SECTIONS: Record<DistrictId, readonly Section[]> = {
  mercadito: [
    { label: 'Explorar anuncios', path: '/mercadito' },
    { label: 'Mis anuncios', path: '/mercadito/mine' },
    { label: 'Publicar un anuncio', path: '/mercadito/publish' },
  ],
  yavayago: [
    { label: 'Viajes', path: '/yavayago/viajes' },
    { label: 'Tiendas', path: '/yavayago/stores' },
    { label: 'Mis pedidos', path: '/yavayago/orders' },
    { label: 'Mapa en vivo', path: '/yavayago/mapa' },
    { label: 'Conducir con YavayaGo', path: '/yavayago/driver' },
  ],
  services: [
    { label: 'Profesionales', path: '/services/providers' },
    { label: 'Pedidos de servicio', path: '/services/requests' },
    { label: 'Pedir un servicio', path: '/services/new' },
  ],
  work: [
    { label: 'Ofertas de trabajo', path: '/work' },
    { label: 'Mis postulaciones', path: '/work/mine' },
    { label: 'Publicar un trabajo', path: '/work/posts/new' },
  ],
  community: [
    { label: 'Todo lo de la comunidad', path: '/community' },
    { label: 'Pedir u ofrecer ayuda', path: '/community/new' },
  ],
  sanctuary: [
    { label: 'Iglesias', path: '/sanctuary/churches' },
    { label: 'Palabra del día', path: '/sanctuary/words' },
    { label: 'Oración', path: '/sanctuary/prayer' },
    { label: 'Una vela por alguien', path: '/sanctuary/vela' },
  ],
  animals: [
    { label: 'Adopción', path: '/animals' },
    { label: 'Perdidos y encontrados', path: '/animals/lost' },
    { label: 'Aprender a cuidarlos', path: '/animals/learn' },
  ],
  hogar: board('hogar', [
    ['rentals', 'Casas y apartamentos en alquiler'], ['rooms', 'Cuartos y vivienda compartida'], ['for_sale', 'Casas en venta'],
    ['land', 'Terrenos y lotes'], ['moving', 'Mudanzas y fletes'], ['furniture', 'Muebles'], ['household', 'Electrodomésticos y cosas del hogar'],
  ]),
  movilidad: board('movilidad', [
    ['shared_rides', 'Viajes compartidos'], ['routes', 'Rutas y transporte diario'], ['freight', 'Fletes y carga'],
    ['vehicle_rental', 'Alquiler de vehículos'], ['vehicles', 'Vehículos y motos'], ['parts', 'Repuestos y llantas'], ['workshops', 'Talleres y mecánica'],
  ]),
  salud: board('salud', [
    ['clinics', 'Clínicas y centros de salud'], ['pharmacies', 'Farmacias'], ['consultations', 'Consultas y especialistas'],
    ['home_care', 'Cuidado en casa y enfermería'], ['mental_health', 'Salud mental'], ['wellness', 'Bienestar, nutrición y ejercicio'],
    ['blood_donation', 'Donación de sangre'], ['medical_equipment', 'Equipo médico y ortopédico'],
  ]),
  aprender: board('aprender', [
    ['courses', 'Cursos y talleres'], ['trades', 'Oficios y capacitación técnica'], ['tutoring', 'Clases particulares y tutorías'],
    ['languages', 'Idiomas'], ['digital_skills', 'Computación y habilidades digitales'], ['scholarships', 'Becas y oportunidades'], ['materials', 'Libros y materiales'],
  ]),
  negocios: board('negocios', [
    ['suppliers', 'Proveedores'], ['wholesale', 'Venta al por mayor'], ['equipment', 'Equipo y maquinaria'], ['premises', 'Locales y bodegas'],
    ['business_services', 'Servicios para negocios'], ['partners', 'Socios e inversión'], ['franchises', 'Franquicias y distribución'],
  ]),
  campo: board('campo', [
    ['harvest', 'Cosechas y productos'], ['buyers', 'Compradores y acopio'], ['livestock', 'Ganado y animales de granja'],
    ['supplies', 'Semillas, abonos e insumos'], ['machinery', 'Maquinaria y herramientas'], ['land_lease', 'Tierras en alquiler o venta'],
    ['farm_work', 'Jornales y trabajo del campo'], ['farm_transport', 'Transporte de carga agrícola'],
  ]),
  barrio: board('barrio', [
    ['notices', 'Avisos del barrio'], ['utilities', 'Cortes de agua, luz e internet'], ['events', 'Eventos y actividades'], ['fairs', 'Ferias y mercados'],
    ['lost_found', 'Perdido y encontrado'], ['giveaways', 'Se regala'], ['neighbour_help', 'Vecinos que ayudan'], ['groups', 'Grupos y reuniones'],
  ]),
  diaspora: board('diaspora', [
    ['home_repairs', 'Arreglos en casa de la familia'], ['errands', 'Mandados y compras'], ['elder_care', 'Cuidado de mayores'],
    ['medical_visits', 'Acompañamiento a citas médicas'], ['deliveries', 'Envíos a la familia'], ['paperwork', 'Trámites y gestiones'],
    ['celebrations', 'Fiestas y celebraciones'], ['property_care', 'Cuidado de casas y terrenos'],
  ]),
};

/**
 * The website's publish forms (platform/src/app/<district>/new and the four
 * district forms the old District screen already opened). A district without
 * a form here has no tile in Publicar.
 */
export const PUBLISH: Partial<Record<DistrictId, { label: string; path: string }>> = {
  mercadito: { label: 'Publicar un anuncio', path: '/mercadito/publish' },
  work: { label: 'Publicar un trabajo', path: '/work/posts/new' },
  services: { label: 'Pedir un servicio', path: '/services/new' },
  community: { label: 'Pedir u ofrecer ayuda', path: '/community/new' },
  animals: { label: 'Reportar perdido o encontrado', path: '/animals/lost' },
  hogar: { label: 'Publicar en Hogar', path: '/hogar/new' },
  movilidad: { label: 'Publicar en Movilidad', path: '/movilidad/new' },
  salud: { label: 'Publicar en Salud', path: '/salud/new' },
  aprender: { label: 'Publicar en Aprender', path: '/aprender/new' },
  negocios: { label: 'Publicar en Negocios', path: '/negocios/new' },
  campo: { label: 'Publicar en Campo', path: '/campo/new' },
  barrio: { label: 'Avisar al barrio', path: '/barrio/new' },
  diaspora: { label: 'Pedir ayuda para tu familia', path: '/diaspora/new' },
};

/** The drawer's four groups: every district exactly once. */
export const DRAWER_GROUPS: readonly { title: string; ids: readonly DistrictId[] }[] = [
  { title: 'Lo esencial', ids: ['mercadito', 'yavayago', 'services', 'work'] },
  { title: 'Casa y vida diaria', ids: ['hogar', 'movilidad', 'salud', 'negocios'] },
  { title: 'Comunidad', ids: ['community', 'barrio', 'diaspora', 'aprender'] },
  { title: 'Cuidado y tierra', ids: ['sanctuary', 'animals', 'campo'] },
];

/**
 * Accent-free, lower-case form for matching what a person types. After NFD,
 * the pattern removes every combining mark: "Diáspora" becomes "diaspora",
 * "Salud" stays "salud". Tester: https://regex101.com/?regex=%5Cp%7BM%7D&flags=gu&flavor=javascript&testString=Dia%CC%81spora
 */
const COMBINING_MARKS = /\p{M}/gu;
export const fold = (s: string): string => s.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase();
