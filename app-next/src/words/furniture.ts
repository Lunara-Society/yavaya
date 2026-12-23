import type { Kind, Role } from '../furniture/build';
import type { Stock } from '../furniture/lumber';

/**
 * "Hacé tu mueble": what is said on it. Where each number and each piece of advice comes from is in docs/hogar/FURNITURE.md;
 * nothing about strength or safety is added or changed here without a source that was read.
 */
export const KINDS: readonly Kind[] = ['bench', 'table', 'shelf'];
export const NAMES: Record<Kind, string> = { bench: 'Banca', table: 'Mesa', shelf: 'Estante' };
const THE: Record<Kind, string> = { bench: 'la banca', table: 'la mesa', shelf: 'el estante' };
export const ROLES: Record<Role, string> = {
  leg: 'Pata', tie: 'Travesaño de abajo', beam: 'Larguero', cross: 'Travesaño de arriba', low: 'Travesaño largo', top: 'Tabla de arriba', side: 'Costado', rest: 'Listón', level: 'Repisa', wall: 'División', back: 'Travesaño de atrás', slant: 'El inclinado',
};
/** What each one is there for. */
export const DOES: Record<Role, string> = {
  leg: 'Lleva todo el peso al suelo.',
  tie: 'Une dos patas y no deja que se abran.',
  beam: 'Va de canto porque así es mucho más fuerte que acostado. De él se agarran los travesaños.',
  cross: 'Sostiene las tablas de arriba cada 40 cm o menos, para que no se hundan ni se rajen.',
  low: 'No deja que se meza de un lado al otro.',
  top: 'Entre una y otra queda un hilo de luz: la madera se hincha con la humedad.',
  side: 'Sostiene todas las repisas.',
  rest: 'La repisa descansa en él y no en los tornillos.',
  level: 'Entre más larga, menos aguanta.',
  wall: 'Parte la repisa en dos tramos cortos, y así aguanta mucho más.',
  back: 'Junta los dos costados. El de arriba también sirve para fijarlo a la pared.',
  slant: 'Sin él, el estante se ladea.',
};
const WOODS: Record<Stock['key'], { one: string; many: string }> = {
  board: { one: 'tabla de 1 × 10', many: 'tablas de 1 × 10' },
  batten: { one: 'regla de 1 × 3', many: 'reglas de 1 × 3' },
  post: { one: 'cuartón de 2 × 4', many: 'cuartones de 2 × 4' },
};
export const wood = (key: Stock['key'], many: number): string => (many === 1 ? WOODS[key].one : WOODS[key].many);

export type Step = { say: string; more?: string; /** Which step of the piece is shown; "apart" shows it all, taken apart. */ shows: number | 'apart' | 'whole' };
type Letters = (role: Role) => string;
const DRILL = 'Antes de cada tornillo, hacé un hoyito más delgado que él. Así agarra bien y la madera no se raja.';
const CUT: Step = { say: 'Cortá todo y ponele a cada pieza su letra', more: 'Con anteojos y mascarilla: el polvo de la madera hace daño a los ojos y a los pulmones. Con sierra eléctrica, nada de guantes ni ropa suelta.', shows: 'apart' };

export const STEPS = {
  onLegs: (l: Letters): Step[] => [
    CUT,
    { say: `Acostá dos patas (${l('leg')}) y unilas abajo con un travesaño (${l('tie')})`, more: `Dos tornillos de 2 pulgadas en cada punta. ${DRILL} Hacé lo mismo con las demás patas.`, shows: 1 },
    { say: `Atornillá los largueros (${l('beam')}) por dentro de las patas`, more: 'De canto y parejos con la punta de arriba. Dos tornillos de 3 pulgadas en cada unión.', shows: 2 },
    { say: `Entre los dos largueros van los travesaños de arriba (${l('cross')})`, more: 'De canto y parejos por arriba, a menos de 40 cm uno del otro. Atornillalos desde afuera, atravesando el larguero: dos tornillos de 3 pulgadas en cada punta.', shows: 3 },
    { say: `Encima de los travesaños de abajo va el largo (${l('low')})`, more: 'Antes de apretar, medí de esquina a esquina: si las dos medidas dan igual, quedó a escuadra.', shows: 4 },
    { say: `Atornillá las tablas de arriba (${l('top')})`, more: 'Dejá un hilo de luz entre una y otra: la madera se hincha con la humedad. En cada travesaño, dos tornillos de 2 pulgadas por tabla.', shows: 5 },
    { say: 'Lijá las esquinas y probalo', more: 'Apoyate fuerte de un lado y del otro. Si se mueve, apretá los tornillos antes de usarlo.', shows: 'whole' },
  ],
  onSides: (l: Letters, middle: boolean, pull: string): Step[] => [
    CUT,
    { say: `Atornillá los listones (${l('rest')}) en los costados (${l('side')})`, more: `Marcá la altura de cada repisa en los dos, midiendo desde abajo. ${DRILL}`, shows: 1 },
    { say: `Poné las repisas (${l('level')}) sobre los listones`, more: 'Atornillalas desde arriba. El peso descansa en el listón: un tornillo en la punta de una tabla agarra menos.', shows: 2 },
    ...(middle ? [{ say: `Meté las divisiones (${l('wall')}) en medio`, more: 'Cada una apoya en la repisa de abajo y sostiene la de arriba.', shows: 3 } as Step] : []),
    { say: `Por detrás van los travesaños (${l('back')}) y el inclinado (${l('slant')})`, more: 'Antes de atornillar el inclinado, medí de esquina a esquina: si las dos medidas dan igual, quedó a escuadra.', shows: 4 },
    { say: 'Fijalo a la pared antes de llenarlo', more: `Por el travesaño de arriba, con tornillos a la pared. Vacío se viene encima con un jalón de unos ${pull}, y un niño que se trepa jala más. Lo pesado va abajo.`, shows: 'whole' },
  ],
};

const metres = (cm: number) => `${(cm / 100).toLocaleString('es-NI', { minimumFractionDigits: 2 })} m`;
export const FURNITURE = {
  title: 'Hacé tu mueble',
  line: 'Dale tus medidas y salen los cortes, la madera que tenés que comprar y cómo se arma.',
  scene: (kind: Kind, apart: boolean) => `${NAMES[kind]} de madera en 3D${apart ? ', con sus piezas separadas' : ''}. Se gira con el dedo.`,
  apart: 'Ver las piezas', whole: 'Verlo armado',
  touch: 'Tocá una pieza para saber qué es.',
  long: 'Largo', high: 'Alto', boards: 'Tablas de ancho', levels: 'Repisas',
  cm: (cm: number) => (cm < 100 ? `${cm} cm` : metres(cm)),
  deep: (boards: number, cm: number) => `${boards} · ${cm} cm`,
  middle: 'División en medio', middleHint: 'Para repisas largas o cosas pesadas',
  strong: '¿Aguanta?',
  seats: (many: number) => (many === 1 ? 'Aguanta a una persona sentada.' : `Aguanta a ${many} personas sentadas.`),
  tableHolds: 'Aguanta más de 100 kg repartidos encima.',
  legs: 'Por el largo le pusimos patas también en medio.',
  weight: 'Peso en cada repisa',
  kilos: (kg: number) => `${kg} kg`,
  like: (kg: number) => (kg < 4 ? '' : `Como ${Math.round(kg / 3.8)} galones de agua`),
  holds: (kg: number) => `Cada repisa aguanta ${kg} kg`,
  sinks: (mm: number) => (mm < 1 ? 'No se le va a notar.' : `Con los años se hunde ${Math.round(mm)} mm en el medio.`),
  drawn: (times: number) => `En el dibujo se hunde ${times} veces más, para que se vea.`,
  tooMuch: (kg: number) => `Es mucho peso: con estas medidas aguanta ${kg} kg. Hacela más corta o ponele una división en medio.`,
  tooMuchStill: (kg: number) => `Es mucho peso: con estas medidas aguanta ${kg} kg. Hacela más corta.`,
  tips: (pull: string) => `Fijalo siempre a la pared. Vacío se viene encima con un jalón de unos ${pull} arriba.`,
  buy: 'Lo que tenés que comprar',
  row: (many: number, key: Stock['key'], varas: number) => `${many} ${wood(key, many)}, de ${varas} varas`,
  screws: (inches: number) => `Tornillos para madera de ${inches === 1.5 ? '1½' : inches} pulgadas`,
  anchors: 'Escuadras y tornillos para la pared', anchorsMany: '2',
  inches: (inches: number, feet: number) => `${inches} pulgadas vara. Son unos ${Math.round(feet)} pies tablares.`,
  price: '¿A cómo está la pulgada de madera?', priceHint: 'Preguntalo donde venden la madera. Con eso sacamos cuánto cuesta.',
  cost: 'La madera te sale en',
  cuts: 'Cómo se corta', cutsLine: 'Cada barra es una de las maderas que comprás. Así sobra lo menos posible.',
  cut: (letter: string, role: Role, many: number, cm: number) => ({ name: `${letter} · ${ROLES[role]}`, value: `${many} de ${cm} cm` }),
  left: (cm: number) => `sobran ${cm}`,
  plank: (key: Stock['key'], varas: number, cuts: string) => `${wood(key, 1)} de ${varas} varas: ${cuts}`,
  make: 'Armarlo paso a paso',
  send: 'Mandar la lista',
  find: 'Que lo haga un carpintero',
  next: 'Listo, sigue', finish: 'Ya quedó',
  stepOf: (step: number, all: number) => `Paso ${step} de ${all}`,
  doneTitle: '¡Lo hiciste vos!',
  doneLine: (kind: Kind) => `Tomale una foto a ${THE[kind]}. Si hacés más, podés venderlos en el Mercadito.`,
  sell: 'Vender uno', again: 'Ver los pasos otra vez',
  fair: 'Las cuentas son para la madera más débil, con nudos, y ya cepillada: 2 cm las tablas y 4.5 cm los cuartones. Medí la tuya. Las uniones también tienen que quedar firmes.',
  list: (kind: Kind, size: string, buy: string[], cuts: string[]) => `Voy a hacer ${kind === 'shelf' ? 'un estante' : kind === 'table' ? 'una mesa' : 'una banca'} de ${size}. ¿Cuánto me sale la madera?\n\n${buy.map((row) => `• ${row}`).join('\n')}\n\nCortada así:\n${cuts.map((row) => `• ${row}`).join('\n')}`,
} as const;
