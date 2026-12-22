import type { Part } from '../engine/motoShape';
import type { Act, Model, Stop, Unit } from '../moto/motoFacts';

/** Words of the motorcycle's tool (src/moto). How each job is done, and where each number comes from: docs/movilidad/MOTO-CARE.md. */
const long = (day: Date, now: Date) => day.toLocaleDateString('es', { day: 'numeric', month: 'long', ...(day.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) });
const many = (n: number, one: string, more: string) => `${n.toLocaleString('es-NI')} ${n === 1 ? one : more}`;
const km = (n: number) => `${Math.round(n).toLocaleString('es-NI')} km`;
const WEEKS = 14;
const TWO_MONTHS = 57;
/** Days as they are said: some days, some weeks, some months. */
const about = (days: number) => {
  if (days < WEEKS) return many(Math.max(1, days), 'día', 'días');
  return days < TWO_MONTHS ? many(Math.round(days / 7), 'semana', 'semanas') : many(Math.round(days / 30), 'mes', 'meses');
};
/** How often, when it goes by the calendar. */
const YEAR = 12;
const often = (months: number) => {
  if (months === 1) return 'una vez al mes';
  return months === YEAR ? 'cada año' : `cada ${months / YEAR} años`;
};
/** How many are due, and of how many nobody has said when they were done. */
const dueWords = (due: number) => {
  if (due === 0) return '';
  return due === 1 ? 'Una cosa ya le toca. Tocala para ver cómo se hace.' : `${due} cosas ya le tocan. Tocalas para ver cómo se hacen.`;
};
const unsaidWords = (unsaid: number, more: boolean) => {
  if (unsaid === 0) return '';
  const which = `De ${unsaid === 1 ? 'una' : unsaid}${more ? ' más' : ''} no sabemos cuándo fue`;
  return `${which}: ${unsaid === 1 ? 'tocala' : 'tocalas'} y decinos, aunque sea más o menos.`;
};
/** "la cadena, el aceite y las llantas". */
const list = (all: readonly string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} y ${all.at(-1)}` : all[0] ?? '');

const MAKER: Record<Exclude<Model, 'other'>, { maker: string; manual: string }> = {
  xr: { maker: 'Honda', manual: 'manual de la Honda XR150L, 2025' },
  ybr: { maker: 'Yamaha', manual: 'manual de la Yamaha YBR125, 2013' },
  fz: { maker: 'Yamaha', manual: 'manual de la Yamaha FZ15, 2020' },
  boxer: { maker: 'Bajaj', manual: 'manual de la Bajaj Boxer BM150' },
};
const NAMES: Record<Part, string> = { chain: 'Cadena', oil: 'Aceite', brakes: 'Frenos', air: 'Filtro de aire', plug: 'Bujía', valves: 'Válvulas', fluid: 'Líquido de frenos', tyres: 'Llantas', lights: 'Luces' };
const THE: Record<Part, string> = { chain: 'la cadena', oil: 'el aceite', brakes: 'los frenos', air: 'el filtro de aire', plug: 'la bujía', valves: 'las válvulas', fluid: 'el líquido de frenos', tyres: 'las llantas', lights: 'las luces' };

export const MOTO = {
  title: 'Tu moto al día',
  lineNew: 'Decinos cuál es y cuánto anda. Tu teléfono te avisa cuándo le toca cada cosa y te enseña a hacerlo.',
  models: { xr: 'Honda XR', ybr: 'Yamaha YBR', fz: 'Yamaha FZ', boxer: 'Bajaj Boxer', other: 'Otra' } as Record<Model, string>,
  mine: 'Mi moto',
  model: '¿Cuál es?',
  modelOther: 'Usamos el plazo más corto de las cuatro marcas, para que nada se pase. Después podés poner los de tu manual.',
  paint: '¿De qué color?',
  paints: { red: 'Roja', black: 'Negra', blue: 'Azul', white: 'Blanca', yellow: 'Amarilla', orange: 'Anaranjada', green: 'Verde', grey: 'Gris' },
  name: '¿Cómo le decís? (opcional)',
  namePlaceholder: 'Ej.: La Negra',
  counts: '¿Le sirve el marcador de kilómetros?',
  countsYes: 'Sí',
  countsNo: 'No, está malo',
  countsNoLine: 'No importa. Contamos por lo que andás cada semana, desde hoy.',
  turn: 'Girá las ruedas hasta lo que marca tu moto',
  week: '¿Cuánto anda por semana?',
  weekHint: (days: number) => `Como ${km(days)} al día, seis días.`,
  km,
  keep: 'Listo',
  edit: 'Cambiar sus datos',
  another: 'Agregar otra moto',
  whose: '¿Cuál moto?',
  remove: 'Borrar esta moto',
  removeAsk: '¿Borrarla de tu teléfono? No se puede recuperar.',

  scene: (name: string) => `${name} en 3D. Girala con el dedo, o tocá una parte para verla de cerca.`,
  hint: 'Girala, o tocá una parte para verla de cerca.',
  whole: 'Ver la moto completa',
  line: (model: string, now: string) => `${model}, ${now}`,
  roughly: (now: string) => `${now}, más o menos`,
  odometer: 'Kilómetros',
  sinceHere: 'Kilómetros desde que la anotaste',
  wheel: (at: number) => ['Unidades', 'Decenas', 'Centenas', 'Miles', 'Decenas de miles', 'Centenas de miles'][at]!,
  counted: (n: number, day: Date, now: Date) => `Le sumamos ${km(n)} por lo que andás, desde el ${long(day, now)}.`,
  setKm: 'Poner los que marca hoy',
  saveKm: 'Guardar los kilómetros',
  cancel: 'Dejarlo como estaba',

  next: 'Lo que le toca',
  summary: (due: number, unsaid: number) => [dueWords(due), unsaidWords(unsaid, due > 0)].filter(Boolean).join(' ') || 'Está al día.',
  names: NAMES,
  also: { plug: 'O candela' } as Partial<Record<Part, string>>,
  jobs: {
    chain: { look: 'Limpiarla, tensarla y aceitarla' }, oil: { renew: 'Cambiarlo' }, brakes: { look: 'Revisar los dos', renew: 'Cambiar pastillas y zapatas' }, air: { look: 'Limpiarlo', renew: 'Cambiarlo' },
    plug: { look: 'Limpiarla', renew: 'Cambiarla' }, valves: { look: 'Ajustarlas en el taller' }, fluid: { renew: 'Cambiarlo en el taller' }, tyres: { look: 'Ponerles aire, en frío' }, lights: { look: 'Arreglarlas' },
  } as Record<Part, Partial<Record<Act, string>>>,
  passed: (n: number) => `Se pasó ${km(n)}`,
  passedDays: (days: number) => `Se pasó ${about(days)}`,
  due: 'Ya le toca',
  within: (n: number, days: number) => `En ${km(n)}, como en ${about(days)}`,
  on: (day: Date, now: Date) => `El ${long(day, now)}`,
  unknown: 'No sabemos cuándo fue',
  isWrong: 'Lo marcaste: algo falla',
  maker: (model: Model, every: string) => (model === 'other' ? `${every}: el plazo más corto de las cuatro marcas.` : `${every}, dice ${MAKER[model].maker}.`),
  own: (every: string) => `${every}, como lo pusiste vos.`,
  every: ({ km: n, months }: { km?: number; months?: number }) => [n ? `cada ${km(n)}` : '', months ? often(months) : ''].filter(Boolean).join(' o '),
  sooner: {
    chain: 'Y siempre que la lavés o le caiga un aguacero.', oil: 'El aceite nuevo es café claro; si está negro y espeso, no esperés.', air: 'En caminos de polvo o con mucha lluvia, mucho antes.', brakes: 'Las pastillas se cambian cuando se les acaba la ranura, sin esperar los kilómetros.',
    tyres: 'Y siempre que las veás bajas.',
  } as Partial<Record<Part, string>>,

  how: 'Cómo se hace',
  steps: {
    chain: ['Apagá el motor, ponela en neutro y dejala sobre su pata.', 'Movela con el dedo para arriba y para abajo, a medio camino entre las dos ruedas dentadas.', 'Limpiala con un trapo seco y un cepillo suave. Con gasolina no: se come los sellos.', 'Girá la rueda con la mano y echale lubricante de cadena, o aceite de transmisión 90. Que no caiga en la llanta ni en los frenos.'],
    oil: ['Dejá el motor encendido de 3 a 5 minutos, apagalo y esperá otros 3.', 'Con la moto derecha, mirá la varilla o la ventanita: el aceite va entre las dos marcas.', 'Para cambiarlo, poné un recipiente debajo, sacá el tapón de abajo y dejá que salga todo. Cerralo y echale el nuevo.', 'El viejo, al taller o a la gasolinera. En el suelo llega al agua que tomamos.'],
    brakes: ['Rodala despacio y frená con uno; después con el otro. Tiene que parar pareja y sin raspar.', 'Adelante, mirá las pastillas: si ya no se les ve la ranura, se acabaron.', 'Atrás, pisá el pedal a fondo y mirá la flechita del tambor: si llega a la marca, hay que cambiar las zapatas.'],
    air: ['Está en la caja que queda detrás del motor, debajo del asiento.', 'Si es de papel, sacudilo con golpecitos y soplalo. Si es de esponja, se lava, se deja secar y se vuelve a poner.', 'Si está roto, cambialo. Nunca la encendás sin filtro: el polvo se come el motor.'],
    plug: ['Con el motor frío, quitale el capuchón y sacala con la llave de bujías.', 'Mirale la punta. Café claro: va bien. Negra o blanca: que un mecánico vea por qué.', 'Cepillala y enroscala primero con la mano, para no dañar la rosca.'],
    valves: ['Es de taller: se miden con el motor frío y una lámina muy fina.', 'Pedilo así: «ajuste de válvulas».', 'Si cuesta arrancarla o suena más que antes, no esperés los kilómetros.'],
    fluid: ['Mirá el vasito junto a la manecilla: tiene que estar arriba de la raya.', 'Si bajó, hay pastillas gastadas o una fuga. Que lo vean hoy.', 'Cambiarlo es de taller. DOT 3 o DOT 4, de un bote sellado.'],
    tyres: ['Medilas en frío, antes de salir, con la manguera de cualquier gasolinera.', 'Dales una vuelta con la mano: ni clavos, ni cortes, ni la lona asomando.'],
    lights: ['Encendela y probá todas: el faro, las direccionales y el pito.', 'Para la luz de atrás, arrimala a una pared y frená: el rojo se tiene que ver.', 'Casi siempre es el foco: cuesta poco y se cambia en minutos.'],
  } as Record<Part, readonly string[]>,
  careful: {
    chain: 'Nunca con el motor encendido: la cadena se lleva los dedos. Si cuelga más de 6 centímetros, no la manejés.', oil: 'Que diga JASO MA. El aceite de carro puede hacer que patine el clutch.', brakes: 'Con los frenos mal no se sale. Llevala caminando al taller.', tyres: 'Con una llanta lisa, rajada o desinflada, no salgás.',
    fluid: 'Si se derrama, limpialo ya: se come la pintura.', lights: 'De noche, sin luces no te ven. Arreglalas antes de que oscurezca.',
  } as Partial<Record<Part, string>>,

  spec: 'De la tuya',
  specOil: (litres: number, grade: string, norm: string) => `${litres.toLocaleString('es-NI', { minimumFractionDigits: 1 })} litro, ${grade}, ${norm}`,
  specAir: { alone: 'Vos solo', two: 'Con pasajero o carga', both: 'Solo o con pasajero', of: ([front, back]: readonly [number, number]) => `${front} adelante, ${back} atrás`, unit: 'Libras de aire' },
  specSlack: 'Se mueve',
  slack: ([least, most]: readonly [number, number]) => `De ${least} a ${most} mm, ${most > 30 ? 'como dos dedos' : 'como dedo y medio'}`,
  specPlug: 'Su bujía',
  specGap: 'Entre las puntas',
  gap: ([least, most]: readonly [number, number]) => `${least} a ${most} mm`,
  specTread: 'Dibujo de la llanta',
  tread: (mm: number) => `${mm} mm por lo menos`,
  specNone: 'Las libras de aire y el aceite de la tuya están en su manual o en una etiqueta de la moto.',

  last: '¿Cuándo fue la última vez?',
  ago: { today: 'Hoy', week: 'Hace una semana', month: 'Hace un mes', quarter: 'Hace tres meses', half: 'Hace medio año', never: 'No me acuerdo' },
  did: {
    chain: { look: 'Ya la aceité' }, oil: { renew: 'Ya se lo cambié' }, brakes: { look: 'Ya los revisé', renew: 'Ya se los cambié' }, air: { look: 'Ya lo limpié', renew: 'Ya lo cambié' }, plug: { look: 'Ya la limpié', renew: 'Ya la cambié' },
    valves: { look: 'Ya se las ajustaron' }, fluid: { renew: 'Ya se lo cambiaron' }, tyres: { look: 'Ya les puse aire' }, lights: { look: 'Ya las arreglé' },
  } as Record<Part, Partial<Record<Act, string>>>,
  noted: (part: Part, days: number) => `Anotado: ${THE[part]}, ${days === 0 ? 'hoy' : `hace ${about(days)}`}.`,
  notedNever: 'Entonces ya le toca. Cuando se lo hagás, anotalo, y desde ahí llevamos la cuenta.',
  undo: 'Deshacer',
  notToday: 'No fue hoy',
  days: 'Hace cuánto',
  daysAgo: (n: number) => (n === 0 ? 'Hoy' : `Hace ${about(n)}`),
  change: 'Cambiar cada cuánto',
  changeLine: 'Si tu manual dice otra cosa, tu manual manda.',
  changeBack: 'Volver a lo de la marca',
  without: 'La mía frena con cable y no lleva líquido',
  with: 'La mía sí lleva líquido',
  withoutLine: 'Dijiste que la tuya no lleva.',

  walk: 'Revisarla antes de salir',
  walkTitle: 'Antes de salir',
  walkLine: 'Treinta segundos, dando la vuelta a la moto.',
  walked: 'Revisada hoy',
  step: (at: number, of: number) => `${at} de ${of}`,
  stops: {
    tyres: { ask: '¿Están duras y sin clavos?', how: 'Apretalas con la mano y dales una mirada.' },
    brakes: { ask: '¿Frenan los dos?', how: 'Empujala un poco y apretá uno. Después el otro.' },
    chain: { ask: '¿Está tensa y con aceite?', how: 'Se mueve como dos dedos y no se ve seca.' },
    oil: { ask: '¿Amaneció sin manchas debajo?', how: 'Mirá el suelo, y el nivel en la varilla o en la ventanita.' },
    lights: { ask: '¿Prenden todas?', how: 'El faro, las direccionales, la de frenar y el pito.' },
    helmet: { ask: '¿Casco puesto y abrochado?', how: 'Bien abrochado, baja más de seis veces el riesgo de morir. El de tu pasajero también.' },
  } as Record<Stop, { ask: string; how: string }>,
  good: 'Está bien',
  bad: 'Algo falla',
  ready: 'Buen viaje',
  readyLine: 'Todo está bien. Luces encendidas, también de día.',
  notReady: 'Así no salgás',
  notReadyLine: (parts: readonly Part[]) => `Primero hay que ver ${list(parts.map((part) => THE[part]))}.`,
  almost: 'Casi lista',
  almostLine: 'De día podés salir con cuidado. Antes de que oscurezca, hay que arreglar las luces.',
  noHelmet: 'Sin casco no: ponételo y abrochalo, aunque sea a la esquina.',
  seeHow: (part: Part) => `Ver ${THE[part]}`,
  finish: 'Terminar',

  fuel: 'Gasolina',
  fuelStart: 'Anotá cuánto le echás. Desde la segunda vez, te decimos cuánto te cuesta cada kilómetro.',
  fuelOnce: 'Una más, y te decimos cuánto te cuesta cada kilómetro.',
  fuelNear: 'Anotala otra vez cuando hayás andado un poco más.',
  perKm: 'Cada kilómetro te cuesta',
  perKmOnly: 'Solo de gasolina. Faltan el aceite, las llantas y tu tiempo.',
  runs: (n: number, unit: Unit) => `Rinde ${n < 20 ? n.toLocaleString('es-NI', { maximumFractionDigits: 1 }) : Math.round(n)} km por ${unit === 'litre' ? 'litro' : 'galón'}.`,
  roughFuel: (times: number) => `Con ${times} veces anotadas es un cálculo a la ligera. Entre más anotés, más se acerca.`,
  odd: 'Algo no cuadra: revisá los kilómetros y lo que marcó la bomba.',
  trip: 'Un viaje de',
  tripBack: 'Ida y vuelta',
  tripCost: (cost: string) => `Te gasta ${cost} de gasolina. Si es un mandado, cobrá siempre más que eso.`,
  fill: 'Anotar lo que le eché',
  paid: '¿Cuánto pagaste?',
  volume: { litre: '¿Cuántos litros? (opcional)', gallon: '¿Cuántos galones? (opcional)' } as Record<Unit, string>,
  units: { litre: 'Litros', gallon: 'Galones' } as Record<Unit, string>,
  unit: '¿Cómo la venden donde vos?',
  noteFill: 'Anotar',
  needPaid: 'Falta cuánto pagaste.',
  fills: (n: number) => `Ver lo anotado (${n})`,
  forgetFill: (day: Date, now: Date) => `Borrar la gasolina del ${long(day, now)}`,

  tell: 'Avisarme cuando le toque algo',
  tellHint: 'A las 8 de la mañana, y nunca dos veces en tres días.',
  alertTitle: (name: string, parts: readonly Part[]) => `${name}: ${list(parts.map((part) => THE[part]))}`,
  alertBody: 'Ya le toca, por lo que andás cada semana. Abrí y mirá cómo se hace.',

  had: (n: number) => `Ver lo que ya le hiciste (${n})`,
  hadTitle: 'Lo que ya le hiciste',
  hadLine: (day: Date, now: Date, at: number) => `${long(day, now)}, ${km(at)}`,
  forget: (part: Part, day: Date, now: Date) => `Borrar ${THE[part]} del ${long(day, now)}`,
  mechanic: 'Mandárselo a mi mecánico',
  mechanicWords: (moto: string, now: string, due: readonly string[], had: readonly string[]) => [`Mi moto: ${moto}, ${now}.`, due.length ? `Le toca:\n${due.map((line) => `• ${line}`).join('\n')}` : 'No tiene nada atrasado.', had.length ? `Lo último que se le hizo:\n${had.map((line) => `• ${line}`).join('\n')}` : ''].filter(Boolean).join('\n\n'),
  fair: (model: Model) => (model === 'other' ? 'Los plazos salen de los manuales de Honda, Yamaha y Bajaj. El de tu moto manda, y tu mecánico te lo confirma.' : `Los plazos salen del ${MAKER[model].manual}. El de tu moto manda, y tu mecánico te lo confirma.`),
} as const;
