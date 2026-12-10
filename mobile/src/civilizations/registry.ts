import { districtById, type District } from '../districts/registry.ts';

/**
 * YAVAYA OMNIS, chapter II: the living civilizations, the owner's fifteen in his
 * order and YavayaGo after them as the sixteenth (AX-D077: the owner made it a
 * world of its own, 10 December 2026). This is the one register the ring, the 3D worlds, Roxi Core and the
 * activity layer all read, so a civilization means the same thing everywhere.
 *
 * Each entry says:
 * - what its world shows, before anyone reads its name (`world`);
 * - where it opens (a native district screen, or the website's own page);
 * - its wings: other district screens that live inside it (none today: YavayaGo
 *   was Movilidad's wing until AX-D077);
 * - the search scopes of its real records (`/api/roxi/search?scope=`), as the
 *   server defines them (platform/src/server/domains/roxi/service.ts). A
 *   civilization without one has no record search, and Roxi says so instead
 *   of inventing results;
 * - which live events count as its activity (`district` on `/api/live`, real
 *   and non-demo, last 24 hours);
 * - the words people use for it, for Roxi Core's local intent router.
 *
 * Nothing here is a count, a listing or a person.
 */
export type CivilizationId =
  | 'mercadito' | 'services' | 'community' | 'sanctuary' | 'animals' | 'work' | 'violeta'
  | 'hogar' | 'movilidad' | 'salud' | 'aprender' | 'negocios' | 'campo' | 'barrio' | 'diaspora' | 'yavayago';

export type Civilization = {
  /** The owner's number, 1..16 (his fifteen, then YavayaGo). */
  number: number;
  id: CivilizationId;
  name: string;
  line: string;
  accent: string;
  /** What its living world is, in a phrase. */
  world: string;
  open: { kind: 'district'; id: string } | { kind: 'web'; path: string };
  /** District screens that live inside this civilization. */
  wings: readonly string[];
  /** Real record search scopes on the server; empty when it has none. */
  scopes: readonly string[];
  /** `district` values of live events that are this civilization's activity. */
  live: readonly string[];
  /** Words (lower case, without accents) that name it or what people come to it for. */
  words: readonly string[];
};

const VIOLET = '#C59BFF';

/** A civilization as written below; its number is its place in the list. */
type Spec = Omit<Civilization, 'number' | 'name' | 'line' | 'accent' | 'open'> & { open?: Civilization['open'] };

/** In the owner's order: the place in this list is the civilization's number. */
const SPECS: readonly Spec[] = [
  { id: 'mercadito', world: 'a living market square: stalls, awnings in the breeze, string lights', wings: [], scopes: ['mercadito'], live: ['mercadito'],
    words: ['mercadito', 'mercado', 'comprar', 'compro', 'vender', 'vendo', 'venta', 'producto', 'precio', 'celular', 'ropa', 'buy', 'sell', 'market'] },
  { id: 'services', world: 'a workshop where gears turn and tools keep working', wings: [], scopes: ['services'], live: ['services'],
    words: ['servicio', 'servicios', 'plomero', 'electricista', 'tecnico', 'reparar', 'arreglar', 'mecanico', 'limpieza', 'service', 'repair', 'plumber'] },
  { id: 'community', world: 'a plaza with a kiosk and a fountain, neighbours meeting', wings: [], scopes: [], live: ['community'],
    words: ['comunidad', 'ayuda', 'ayudar', 'vecinos', 'apoyo', 'donar', 'community', 'help'] },
  { id: 'sanctuary', world: 'a white chapel with a bell tower and candles at the door', wings: [], scopes: ['sanctuary'], live: ['sanctuary'],
    words: ['santuario', 'iglesia', 'oracion', 'orar', 'rezar', 'vela', 'misa', 'church', 'prayer', 'candle'] },
  { id: 'animals', world: 'a meadow with a dog house, a pond and birds circling', wings: [], scopes: ['animals'], live: ['animals'],
    words: ['animales', 'animal', 'perro', 'perrito', 'gato', 'gatito', 'mascota', 'adoptar', 'adopcion', 'rescate', 'perdido', 'dog', 'cat', 'pet', 'adopt'] },
  { id: 'work', world: 'office towers whose windows light up and a crane at work', wings: [], scopes: ['work'], live: ['work'],
    words: ['trabajo', 'empleo', 'chamba', 'vacante', 'contratar', 'oferta de trabajo', 'puesto', 'job', 'jobs', 'work', 'hire'] },
  { id: 'violeta', world: 'a protected garden under a dome of light, lotus flowers opening', wings: [], scopes: [], live: [],
    words: ['violeta', 'espacio violeta', 'mujeres', 'mujer', 'protegida', 'women'], open: { kind: 'web', path: '/violeta' } },
  { id: 'hogar', world: 'a house that builds itself, room by room', wings: [], scopes: ['hogar'], live: ['hogar'],
    words: ['hogar', 'casa', 'cuarto', 'alquiler', 'alquilar', 'renta', 'apartamento', 'vivienda', 'home', 'house', 'room', 'rent'] },
  { id: 'movilidad', world: 'an intelligent transport network: roads, a bus at the light, a car and a van on their rounds', wings: [], scopes: ['movilidad'], live: ['movilidad'],
    words: ['movilidad', 'transporte', 'carro', 'auto', 'moto', 'bus', 'vehiculo', 'vehiculos', 'car'] },
  { id: 'salud', world: 'a clinic with its cross, a heartbeat and plants', wings: [], scopes: ['salud'], live: ['salud'],
    words: ['salud', 'bienestar', 'medico', 'doctor', 'clinica', 'farmacia', 'cita', 'health', 'clinic'] },
  { id: 'aprender', world: 'a school with books that open and letters that float', wings: [], scopes: ['aprender'], live: ['aprender'],
    words: ['aprender', 'clase', 'clases', 'curso', 'cursos', 'escuela', 'estudiar', 'tutor', 'learn', 'course', 'class'] },
  { id: 'negocios', world: 'a storefront with columns and bars that grow', wings: [], scopes: ['negocios'], live: ['negocios'],
    words: ['negocios', 'negocio', 'proveedor', 'proveedores', 'mayorista', 'empresa', 'emprender', 'business', 'supplier'] },
  { id: 'campo', world: 'a farm ecosystem: crop rows in the wind, a windmill, a volcano on the horizon', wings: [], scopes: ['campo'], live: ['campo'],
    words: ['campo', 'cosecha', 'ganado', 'finca', 'tractor', 'semilla', 'agricultura', 'vaca', 'farm', 'harvest', 'livestock'] },
  { id: 'barrio', world: 'a street of colourful houses, a lamp that lights at dusk', wings: [], scopes: ['barrio'], live: ['barrio'],
    words: ['barrio', 'aviso', 'avisos', 'corte de agua', 'corte de luz', 'apagon', 'vecindario', 'neighbourhood', 'neighborhood', 'notice'] },
  { id: 'diaspora', world: 'a turning globe with arcs of light to where family lives', wings: [], scopes: ['diaspora'], live: ['diaspora'],
    words: ['diaspora', 'familia afuera', 'desde lejos', 'exterior', 'extranjero', 'family abroad'] },
  { id: 'yavayago', world: 'Roxi on the YAVAYA delivery bike, riding the loop road round the depot', wings: [], scopes: ['yavayago'], live: ['yavayago'],
    words: ['yavayago', 'yavaya go', 'entrega', 'entregas', 'envio', 'mandado', 'domicilio', 'viaje', 'viajes', 'ride', 'delivery', 'pedido'] },
];

function complete(s: Spec, index: number): Civilization {
  const number = index + 1;
  const d: District | undefined = districtById(s.id);
  if (d) return { ...s, number, name: d.name.es, line: d.line.es, accent: d.accent, open: s.open ?? { kind: 'district', id: d.id } };
  // Espacio Violeta is the website's own space, not a district screen.
  return { ...s, number, name: 'Espacio Violeta', line: 'Un lugar protegido para mujeres', accent: VIOLET, open: s.open ?? { kind: 'web', path: `/${s.id}` } };
}

export const CIVILIZATIONS: readonly Civilization[] = SPECS.map(complete);

export const civilizationById = (id: string): Civilization | undefined => CIVILIZATIONS.find((c) => c.id === id);

/** The civilization a district screen belongs to: itself, or the one it is a wing of. */
export const civilizationOfDistrict = (districtId: string): Civilization | undefined =>
  civilizationById(districtId) ?? CIVILIZATIONS.find((c) => c.wings.includes(districtId));

/** Which civilization a live event belongs to, from its `district` field. */
export const civilizationOfLive = (district: string | null | undefined): Civilization | undefined =>
  (district ? CIVILIZATIONS.find((c) => c.live.includes(district)) : undefined);
