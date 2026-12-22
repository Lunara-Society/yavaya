import type { Glow, Pose } from '../engine/insideScene';

/**
 * "Por dentro": what each piece of a toilet, a tap and a gas cylinder is for, how it fails, and how it is put right. Every
 * piece of advice comes from a source that was read: docs/hogar/INSIDE.md says which, sentence by sentence. Nothing is added
 * or changed here without one. A gas leak is found at home and put right by a technician: there is no guide to repair it.
 */
export type Thing = 'toilet' | 'tap' | 'gas';
export const THINGS: readonly Thing[] = ['toilet', 'tap', 'gas'];

export type PartWords = { name: string; also?: string; does: string; fails?: string; care?: string };

export const PARTS: Record<Thing, Record<string, PartWords>> = {
  toilet: {
    flapper: { name: 'El sapito', also: 'También le dicen sapo, sello o tapón', does: 'Tapa el hoyo del fondo. Cuando jalás la palanca se levanta, deja caer el agua y vuelve a tapar.', fails: 'Con los años el hule se deshace, y el agua se va de a poquito, sin hacer ruido.', care: 'Cambialo al menos cada 5 años.' },
    float: { name: 'El flotador', also: 'O boya. En los inodoros nuevos no es una bola: sube por un tubo', does: 'Sube con el agua. Cuando el tanque está lleno, cierra la entrada.', fails: 'Si se raja, se llena de agua y ya no flota: el tanque nunca termina de llenarse.' },
    valve: { name: 'La válvula de entrada', does: 'Deja entrar el agua hasta que el flotador la cierra.', fails: 'Si levantás el flotador con la mano y sigue entrando agua, la que falla es ella.' },
    tube: { name: 'El tubo de rebalse', does: 'Si el agua sube de más, se va por aquí a la taza y no al piso.', fails: 'Si el agua se mete todo el tiempo, el flotador quedó muy alto.' },
    chain: { name: 'La cadena', does: 'Une la palanca con el sapito.', fails: 'Muy corta, no lo deja cerrar. Muy larga, se le mete debajo.' },
    handle: { name: 'La palanca', does: 'Por dentro tiene un brazo que jala la cadena.', fails: 'Si se le afloja la tuerca, hay que moverla para que el agua deje de correr.' },
    seat: { name: 'El asiento', does: 'Es el borde donde el sapito cierra.', fails: 'Si tiene sarro, el sapito no tapa bien.' },
    shut: { name: 'La llave de paso', also: 'Está debajo del tanque', does: 'Le corta el agua solo al inodoro. El resto de la casa sigue con agua.', care: 'Se cierra girándola como las agujas del reloj.' },
    bowl: { name: 'La taza', does: 'Recibe el agua del tanque y se la lleva.', care: 'Si echás color en el tanque y aparece aquí sin que nadie lo use, hay fuga.' },
  },
  tap: {
    washer: { name: 'El empaque', does: 'Es una ruedita de hule. Aprieta contra el asiento y tapa el agua.', fails: 'Con el uso se gasta, y por eso gotea.', care: 'Cerrá la llave con suavidad: apretarla de más lo daña.' },
    stem: { name: 'El vástago', also: 'O eje', does: 'Sube y baja cuando girás la perilla. En la punta de abajo lleva el empaque.' },
    seat: { name: 'El asiento', does: 'Es el borde donde aprieta el empaque.', fails: 'Si está gastado o rajado, gotea aunque el empaque sea nuevo. Lo empareja un fontanero.' },
    nut: { name: 'La tuerca', does: 'Sostiene el vástago y no deja que el agua se salga por arriba.', fails: 'Si se afloja, moja junto a la perilla.' },
    grip: { name: 'La perilla', does: 'La girás, y el vástago sube o baja.', care: 'El tornillo que la sostiene está debajo de la tapita.' },
    spout: { name: 'El pico', does: 'Por aquí sale el agua.', fails: 'Si gotea por aquí con la llave cerrada, es el empaque.' },
    shut: { name: 'La llave de paso', does: 'Corta el agua antes de que llegue.', care: 'Si no hay una cerca, cerrá la de toda la casa.' },
  },
  gas: {
    cylinder: { name: 'El cilindro', also: 'Tambo, chimbo o tanque, según el país', does: 'Adentro el gas está líquido, transparente como el agua. Arriba se hace vapor, y ese vapor es el que arde.', care: 'Siempre parado, donde corra el aire, y lejos de la cocina y de los enchufes.' },
    tare: { name: 'La tara', also: 'El número grabado en el cuello', does: 'Es lo que pesa el cilindro vacío. Todo lo que pesa de más es gas.', care: 'Con ella sabés si te lo vendieron completo.' },
    valve: { name: 'La válvula', does: 'Es la salida del cilindro.', care: 'De la planta viene con un sello. Si no lo trae, o si tiene fuga, no lo recibás.' },
    seal: { name: 'El empaque', does: 'Es un aro de hule entre la válvula y el regulador. No deja que se escape el gas.', fails: 'Si se pincha o se raja, hay fuga. Por eso el sello no se quita con cuchillo ni tijera.' },
    regulator: { name: 'El regulador', does: 'El gas sale del cilindro con demasiada fuerza. El regulador se la baja.', care: 'Cambialo cada 2 años, junto con la manguera. Hay empresas que piden cada año.' },
    lever: { name: 'La palanquita', does: 'Abre y cierra el paso del gas.', care: 'Cerrala cuando salgás de la casa.' },
    hose: { name: 'La manguera', does: 'Lleva el gas a la cocina.', fails: 'La de regar no aguanta el gas. Tiene que ser una para gas.', care: 'Cambiala cada 2 años.' },
    clamp: { name: 'La abrazadera', does: 'Aprieta la manguera para que el gas no se salga.', care: 'Va una en cada punta.' },
  },
};

/** A page that is not a guide. */
export type PageId = 'drops' | 'weigh' | 'smell';
export type GuideId = 'runs' | 'dye' | 'flapper' | 'over' | 'valve' | 'chain' | 'weak' | 'washer' | 'above' | 'soap' | 'leak' | 'change';
/** Where an answer leads: to a guide, to the next step, to the end, or to somebody who knows. */
export type To = GuideId | 'next' | 'done' | 'help';

export type Step = {
  say: string;
  more?: string;
  /** What changes in the machine; the rest stays as the steps before left it. */
  pose?: Pose;
  /** The piece that is seen close. Without one, all of it. */
  part?: string;
  glow?: Readonly<Record<string, Glow>>;
  /** It works by itself for this many seconds as the step begins. */
  run?: number;
  /** Something that has to be waited for. */
  minutes?: number;
  answers?: readonly { say: string; to: To }[];
};
export type Guide = {
  thing: Thing;
  title: string;
  why: string;
  need?: string;
  /** The fault, as it is seen before it is put right. Without it, the guide begins with its first step. */
  shows?: Pick<Step, 'pose' | 'part' | 'glow'>;
  steps: readonly Step[];
  /** What is said when it worked. */
  end?: string;
  /** How it is told to whoever comes to help, when it did not. */
  tried?: string;
};

const YES = 'Sí', NO = 'No';
const cover: Step = { say: 'Levantá la tapa del tanque', more: 'Ponela acostada en el piso. Es de loza y pesa.', pose: { lid: 1 } };
const closeWater: Step = { say: 'Cerrá la llave de paso', more: 'Está debajo del tanque. Girala como las agujas del reloj, sin forzarla.', part: 'shut', pose: { supply: 0 } };

export const GUIDES: Record<GuideId, Guide> = {
  runs: {
    thing: 'toilet', title: 'Corre agua todo el tiempo', why: 'El agua se está yendo por uno de dos lados: por arriba o por el fondo.',
    steps: [
      cover,
      { say: '¿El agua se mete en el tubo de rebalse?', more: 'Es el tubo parado, abierto arriba.', part: 'tube', pose: { high: 1 }, glow: { tube: 'wrong' }, answers: [{ say: YES, to: 'over' }, { say: NO, to: 'flapper' }] },
    ],
  },
  dye: {
    thing: 'toilet', title: 'La prueba del color', why: 'Hay fugas que no se oyen. El color las delata.', need: 'Colorante de comida. También sirve un poco de café.',
    shows: { pose: { leaks: 1 }, part: 'flapper', glow: { flapper: 'wrong' } },
    steps: [
      cover,
      { say: 'Echá unas gotas de color en el tanque', more: 'No jalés la palanca.', part: 'chain', pose: { dye: 1, leaks: 0 } },
      { say: 'Esperá 15 minutos', more: 'Que nadie lo use mientras tanto.', minutes: 15 },
      { say: '¿El agua de la taza tiene color?', part: 'bowl', pose: { bowl: 1 }, answers: [{ say: YES, to: 'flapper' }, { say: NO, to: 'done' }] },
    ],
    end: 'El sapito tapa bien: por ahí no se va el agua. Jalá la palanca para que el color no manche.',
  },
  flapper: {
    thing: 'toilet', title: 'Cambiar el sapito', tried: 'cambiarle el sapito', why: 'El hule ya no tapa bien, y el agua se va por el fondo.', need: 'Un sapito nuevo y un trapo.',
    shows: { pose: { lid: 1, leaks: 1 }, part: 'flapper', glow: { flapper: 'wrong' } },
    steps: [
      { ...closeWater, pose: { supply: 0, leaks: 0, lid: 1 } },
      { say: 'Jalá la palanca para vaciar el tanque', part: 'handle', pose: { press: 1 } },
      { say: 'Pasale el dedo al sapito', more: 'Si te quedan rayas en el dedo, el hule ya no sirve.', part: 'flapper', pose: { press: 0 }, glow: { flapper: 'wrong' } },
      { say: 'Soltale la cadena y sacalo', part: 'flapper', pose: { gone: 1 }, glow: { flapper: 'wrong' } },
      { say: 'Limpiá el asiento', more: 'Con el trapo, donde cierra el sapito. Que no quede sarro.', part: 'seat', glow: { seat: 'new' } },
      { say: 'Llevá el viejo a la ferretería', more: 'Así te dan uno igual.', part: 'flapper', glow: { flapper: 'wrong' } },
      { say: 'Poné el nuevo y enganchale la cadena', more: 'Que quede justo encima del asiento.', part: 'flapper', pose: { gone: 0 }, glow: { flapper: 'new' } },
      { say: 'Abrí la llave de paso', more: 'Esperá que se llene y jalá la palanca para probar.', pose: { supply: 1 }, glow: { flapper: 'new' } },
      { say: '¿Ya no se va el agua?', pose: {}, answers: [{ say: YES, to: 'done' }, { say: NO, to: 'help' }] },
    ],
    end: 'Ya no se te va el agua. Una fuga así bota miles de litros al año.',
  },
  over: {
    thing: 'toilet', title: 'Bajar el flotador', tried: 'bajarle el flotador', why: 'El tanque se llena de más, y lo que sobra se va por el tubo.',
    shows: { pose: { lid: 1, high: 1 }, part: 'tube', glow: { float: 'wrong' } },
    steps: [
      { say: 'Levantá el flotador con la mano. ¿Deja de entrar agua?', part: 'float', pose: { lid: 1, high: 1 }, glow: { float: 'wrong' }, answers: [{ say: YES, to: 'next' }, { say: NO, to: 'valve' }] },
      { say: 'Mirá si está rajado', more: 'Si tiene agua adentro ya no flota, y hay que cambiarlo.', part: 'float' },
      { say: 'Bajalo un poquito', more: 'Casi siempre hay un tornillo donde el brazo se junta con la válvula. Si el tuyo sube por un tubo, apretá el clip y corrélo hacia abajo.', part: 'valve', pose: { high: -0.2 }, glow: { valve: 'new' } },
      { say: 'Jalá la palanca y esperá que se llene', more: 'El agua tiene que parar un dedo por debajo de la boca del tubo.', part: 'tube', run: 0.5 },
      { say: '¿Paró debajo del tubo?', part: 'tube', answers: [{ say: YES, to: 'done' }, { say: NO, to: 'help' }] },
    ],
    end: 'El tanque ya se llena hasta donde debe.',
  },
  valve: {
    thing: 'toilet', title: 'Falla la válvula de entrada', tried: 'levantar el flotador, y sigue entrando agua', why: 'Aunque el flotador la empuje, ya no cierra. Hay que repararla o cambiarla.',
    steps: [{ say: 'Cerrá la llave de paso mientras tanto', more: 'Así no se pierde agua. Para usarlo, abrila un momento y volvé a cerrar.', part: 'shut', pose: { lid: 1, supply: 0 }, glow: { valve: 'wrong' }, answers: [{ say: 'Listo. ¿Y ahora?', to: 'help' }] }],
  },
  chain: {
    thing: 'toilet', title: 'Arreglar la cadena', tried: 'arreglarle la cadena', why: 'La cadena quedó muy corta o muy larga, o se aflojó la palanca.',
    shows: { pose: { lid: 1, held: 1 }, part: 'chain', glow: { chain: 'wrong' } },
    steps: [
      { say: 'Mirá la cadena con el sapito cerrado', more: 'No tiene que quedar ni tirante ni muy suelta.', part: 'chain', pose: { lid: 1, held: 1 }, glow: { chain: 'wrong' } },
      { say: 'Enganchala en otro eslabón', more: 'Tirante, no deja cerrar al sapito. Muy larga, se le mete debajo.', part: 'chain', pose: { held: 0 }, glow: { chain: 'new' } },
      { say: 'Apretá la tuerca de la palanca', more: 'Es la que la sostiene al tanque, por dentro.', part: 'handle', glow: { handle: 'new' } },
      { say: 'Jalá la palanca. ¿Cierra sola?', part: 'chain', run: 0.5, answers: [{ say: YES, to: 'done' }, { say: NO, to: 'flapper' }] },
    ],
    end: 'Ya no hay que mover la palanca.',
  },
  weak: {
    thing: 'toilet', title: 'Baja con poca fuerza', tried: 'subirle el flotador', why: 'Si el tanque se llena poco, el agua no tiene con qué empujar.',
    shows: { pose: { lid: 1, high: -1 }, part: 'float', glow: { float: 'wrong' } },
    steps: [
      { say: 'Mirá si la llave de paso está abierta del todo', part: 'shut', pose: { lid: 1, high: -1 } },
      { say: 'Fijate hasta dónde llega el agua', more: 'Tiene que quedar un dedo por debajo de la boca del tubo de rebalse.', part: 'tube', pose: { high: -1 }, glow: { float: 'wrong' } },
      { say: 'Subí un poquito el flotador', more: 'Con el tornillo del brazo. Si el tuyo sube por un tubo, apretá el clip y corrélo hacia arriba.', part: 'float', pose: { high: 0 }, glow: { float: 'new' } },
      { say: 'Jalá la palanca. ¿Baja con más fuerza?', run: 0.5, answers: [{ say: YES, to: 'done' }, { say: NO, to: 'help' }] },
    ],
    end: 'Ya se llena hasta donde debe.',
  },

  washer: {
    thing: 'tap', title: 'Cambiar el empaque', tried: 'cambiarle el empaque', why: 'El hule del fondo se gastó y ya no tapa bien.', need: 'Un empaque igual, una llave francesa y un destornillador.',
    shows: { pose: { worn: 1 }, part: 'washer', glow: { washer: 'wrong' } },
    steps: [
      { say: 'Cerrá la llave de paso', more: 'Si no hay una cerca, cerrá la de toda la casa.', part: 'shut', pose: { supply: 0, worn: 0 } },
      { say: 'Abrí la llave del todo', more: 'Para que salga el agua que quedó en el tubo.', part: 'grip', pose: { turn: 1 } },
      { say: 'Quitá la tapita y el tornillo', part: 'grip', pose: { cap: 1 } },
      { say: 'Sacá la perilla', more: 'En algunas llaves solo está encajada.', part: 'grip', pose: { grip: 1 } },
      { say: 'Aflojá la tuerca', more: 'Con la llave francesa. Con la otra mano sostené la llave de agua, para no forzar el tubo.', part: 'nut', pose: { nut: 1 } },
      { say: 'Sacá el vástago', more: 'En la punta de abajo viene el empaque.', part: 'stem', pose: { stem: 1 } },
      { say: 'Quitale el tornillito y cambiá el empaque', more: 'Llevá el viejo a la ferretería: el nuevo tiene que ser igual.', part: 'washer', pose: { washer: 1 }, glow: { washer: 'wrong' } },
      { say: 'Mirá el asiento, adentro', more: 'Si está gastado o rajado, va a seguir goteando. Ese lo empareja un fontanero.', part: 'seat', glow: { seat: 'new' } },
      { say: 'Armala otra vez, al revés', more: 'Con la llave en posición de abierta.', pose: { washer: 0, stem: 0, nut: 0, grip: 0, cap: 0 }, glow: { washer: 'new' } },
      { say: 'Abrí la llave de paso y probala. ¿Dejó de gotear?', pose: { supply: 1, turn: 0 }, glow: { washer: 'new' }, answers: [{ say: YES, to: 'done' }, { say: NO, to: 'help' }] },
    ],
    end: 'Ya no gotea. Cerrala siempre con suavidad, y el empaque te va a durar más.',
  },
  above: {
    thing: 'tap', title: 'Se sale por arriba', tried: 'apretarle la tuerca', why: 'El agua sube por el vástago porque la tuerca se aflojó, o porque se gastó lo que sella debajo de ella.', need: 'Una llave francesa.',
    shows: { pose: { turn: 1 }, part: 'nut', glow: { nut: 'wrong' } },
    steps: [
      { say: 'Con el agua abierta, apretá la tuerca un cuarto de vuelta', more: 'Como las agujas del reloj. No la forcés.', part: 'nut', pose: { turn: 1 }, glow: { nut: 'wrong' } },
      { say: '¿Dejó de salir?', more: 'Si salió menos pero no paró, dale un poquito más.', part: 'nut', glow: { nut: 'new' }, answers: [{ say: YES, to: 'done' }, { say: NO, to: 'help' }] },
    ],
    end: 'Era solo la tuerca.',
  },

  soap: {
    thing: 'gas', title: 'La prueba del jabón', why: 'Es la forma segura de saber si se escapa el gas. Nunca con un fósforo.', need: 'Agua con bastante jabón y una esponja.',
    shows: { pose: { soap: 1 }, part: 'regulator' },
    steps: [
      { say: 'Que no haya nada encendido cerca', more: 'Ni la cocina, ni un cigarro, ni una vela.', pose: { soap: 0 } },
      { say: 'Ponele jabón al regulador y a la manguera', more: 'Donde el regulador entra en el cilindro, y donde empieza la manguera.', part: 'regulator', pose: { soap: 1 } },
      { say: 'Miralo un momento. ¿Se hacen burbujas que crecen?', more: 'Con el regulador abierto y la cocina apagada.', part: 'seal', pose: { leak: 1 }, answers: [{ say: YES, to: 'leak' }, { say: NO, to: 'done' }] },
    ],
    end: 'No hay fuga en esas uniones. Repetila cada vez que cambiés el cilindro.',
  },
  leak: {
    thing: 'gas', title: 'Hay fuga', why: 'No la arreglés vos: el cilindro solo lo repara gente capacitada.',
    steps: [
      { say: 'Cerrá el regulador', more: 'Con su palanquita.', part: 'lever', pose: { flows: 0, leak: 0, soap: 0 }, glow: { lever: 'wrong' } },
      { say: 'Abrí puertas y ventanas', more: 'No encendás ni apagués nada: ni la luz, ni la cocina, ni un aparato.', glow: { seal: 'wrong' } },
      { say: 'No lo usés hasta que lo revisen', more: 'Llamá a la empresa que te lo vendió, desde afuera de la casa. Si el olor no se va, salgan todos y llamá a los bomberos.', answers: [{ say: 'Llamar a los bomberos', to: 'help' }] },
    ],
  },
  change: {
    thing: 'gas', title: 'Cambiar el cilindro', why: 'Sin prisa, con todo apagado, y siempre con la prueba del jabón al final.',
    shows: { pose: { fill: 0.04 }, part: 'cylinder' },
    steps: [
      { say: 'Apagá la cocina y todo lo que tenga llama', more: 'También las velas y los cigarros.', pose: { fill: 0.04 } },
      { say: 'Cerrá el regulador', part: 'lever', pose: { flows: 0 } },
      { say: 'Quitá el regulador del cilindro vacío', part: 'regulator', pose: { off: 1 } },
      { say: 'Revisá el nuevo antes de recibirlo', more: 'Que traiga su sello, y que no tenga golpes ni óxido.', part: 'valve', pose: { fill: 1, band: 1 }, glow: { valve: 'new' } },
      { say: 'Quitale el sello con la mano', more: 'Sin cuchillo ni tijera: si pinchás el empaque, va a tener fuga.', part: 'seal', pose: { band: 0 }, glow: { seal: 'new' } },
      { say: 'Poné el regulador hasta que quede firme', part: 'regulator', pose: { off: 0 } },
      { say: 'Hacé la prueba del jabón', more: 'Cada vez, aunque no huela a nada.', part: 'regulator', pose: { soap: 1 }, answers: [{ say: 'Hacerla ahora', to: 'soap' }] },
    ],
  },
};

/** What people see happen, in their words, and where it leads. */
export const TROUBLES: Record<Thing, readonly { say: string; to: GuideId | PageId; tone?: 'danger' }[]> = {
  toilet: [{ say: 'Se oye correr el agua todo el tiempo', to: 'runs' }, { say: 'Se llena solo, sin que nadie lo use', to: 'flapper' }, { say: 'Hay que mover la palanca para que pare', to: 'chain' }, { say: 'Baja con poca fuerza', to: 'weak' }, { say: 'No sé si tiene fuga', to: 'dye' }],
  tap: [{ say: 'Gotea aunque esté cerrada', to: 'washer' }, { say: 'Se sale por arriba, junto a la perilla', to: 'above' }, { say: '¿Cuánta agua se me va?', to: 'drops' }],
  gas: [{ say: 'Huele a gas', to: 'smell', tone: 'danger' }, { say: '¿Tendrá fuga?', to: 'soap' }, { say: 'Hay que cambiar el cilindro', to: 'change' }, { say: '¿Me lo vendieron completo? ¿Cuánto queda?', to: 'weigh' }],
};

/** Who takes a complaint about a cylinder that is not full, where the number was read in an official page. */
export const COMPLAIN: Readonly<Record<string, { who: string; number: string }>> = {
  gt: { who: 'la DIACO', number: '1550' },
  sv: { who: 'la Defensoría del Consumidor', number: '910' },
  ni: { who: 'el INE', number: '2277-4040' },
};

export const INSIDE = {
  title: 'Por dentro',
  line: 'Abrilo, mirá qué tiene y arreglalo paso a paso.',
  things: { toilet: 'Inodoro', tap: 'Llave', gas: 'Gas' } as Record<Thing, string>,
  named: { toilet: 'el inodoro', tap: 'la llave de agua', gas: 'el cilindro de gas' } as Record<Thing, string>,
  views: { whole: 'Entero', inside: 'Por dentro', apart: 'Desarmado' },
  view: 'Cómo verlo',
  run: { toilet: 'Jalar la palanca', tap: 'Abrir la llave' } as Partial<Record<Thing, string>>,
  hint: 'Giralo con el dedo. Tocá una pieza y te digo para qué sirve.',
  trouble: '¿Qué le pasa?',
  parts: 'Todas las piezas',
  scene: (name: string, how: string) => `${name.charAt(0).toUpperCase()}${name.slice(1)} en 3D, ${how}`,
  how: { whole: 'entero', inside: 'cortado para ver adentro', apart: 'con sus piezas separadas' },
  does: '¿Para qué sirve?', fails: '¿Cómo falla?', care: 'Cuidalo así',
  fix: 'Si es esto lo que tenés',
  need: 'Vas a necesitar',
  start: 'Empezar', next: 'Siguiente', again: 'Volver al principio',
  then: (say: string) => `Después: ${say.charAt(0).toLowerCase()}${say.slice(1)}`,
  step: (at: number, of: number) => `Paso ${at} de ${of}`,
  loud: 'Que me lo lea en voz alta', quiet: 'Dejar de leer',
  wait: (minutes: number) => `Avisame en ${minutes} minutos`,
  left: 'Faltan',
  waitDone: 'Ya, seguir',
  noWait: 'Seguir sin esperar',
  alertTitle: 'Mirá la taza del inodoro',
  alertBody: 'Ya pasaron los 15 minutos. Si el agua tiene color, hay fuga.',
  doneTitle: 'Quedó arreglado',
  fineTitle: 'Por aquí todo bien',
  helpTitle: { toilet: 'Esto ya es para un fontanero', tap: 'Esto ya es para un fontanero', gas: 'Llamá desde afuera' } as Record<Thing, string>,
  helpLine: 'Hiciste lo que se puede hacer en casa. Mandale esto y ya sabe qué traer.',
  send: 'Mandárselo por WhatsApp',
  find: 'Buscar quién ayude cerca',
  words: (thing: string, trouble: string, tried: string) => `Hola. Necesito ayuda con ${thing}. ${trouble}.${tried ? ` Ya probé a ${tried}, y sigue igual.` : ''} ¿Cuánto me cobrás por venir a verlo?`,
  close: 'Mientras tanto, dejá cerrada la llave de paso.',

  smellAsk: 'Qué hacer ya, y a quién llamar',
  smellTitle: 'Si huele a gas, salí',
  smellLine: 'Leé esto afuera, lejos de la casa.',
  smell: [
    { say: 'No encendás ni apagués nada', more: 'Ni la luz, ni la cocina, ni un aparato. Una chispa basta.' },
    { say: 'Abrí puertas y ventanas', more: 'El gas pesa más que el aire: se queda en el piso.' },
    { say: 'Cerrá el regulador, si podés sin peligro' },
    { say: 'Salgan todos' },
    { say: 'Llamá desde afuera', more: 'El teléfono, adentro, también puede hacer chispa.' },
  ],
  fire: (number: string) => `Llamar a los bomberos: ${number}`,
  urgent: (number: string) => `Llamar a emergencias: ${number}`,

  dropsTitle: 'Contá las gotas',
  dropsLine: 'Parate frente a tu llave. Tocá el botón cada vez que cae una gota.',
  drop: 'Cayó una gota',
  more: (left: number) => (left === 1 ? 'Una más' : `${left} más`),
  perMinute: (n: number) => (n === 1 ? '1 gota por minuto' : `${n} gotas por minuto`),
  perDay: 'litros al día',
  month: 'En un mes', year: 'En un año',
  litres: (n: string) => `${n} litros`,
  buckets: 'En cubetas de 5 galones',
  dropsFair: 'Cuento un cuarto de mililitro por gota, como el Servicio Geológico de Estados Unidos. La tuya puede ser más grande o más chica.',
  dropsAgain: 'Contar otra vez',
  dropsFix: 'Cambiar el empaque',

  weighTitle: '¿Cuánto gas tiene?',
  weighLine: 'Lo que pesa, menos la tara, es el gas.',
  weighWhy: { new: 'Lo voy a comprar', used: 'Ya lo estoy usando' },
  weighWhich: '¿Para qué?',
  size: 'De cuántas libras es',
  unit: 'Tu pesa está en', units: { lb: 'Libras', kg: 'Kilos' },
  total: 'Lo que pesa ahora', totalHint: 'Con todo y gas, sin el regulador',
  tare: 'La tara', tareHint: 'Está grabada en el cuello del cilindro',
  ask: 'Pedí que te lo pesen ahí mismo, antes de pagar.',
  has: (amount: string) => `Tiene ${amount} de gas`,
  whole: 'Viene completo.',
  almost: (amount: string) => `Le faltan ${amount}. Tan poquito puede ser de la pesa.`,
  short: (amount: string) => `Le faltan ${amount}. No lo recibás.`,
  complain: (who: string, number: string) => `Para denunciarlo: ${who}, al ${number}.`,
  complainAny: 'Podés denunciarlo en la oficina del consumidor de tu país.',
  odd: 'Revisá los números: así no puede ser.',
  remains: (percent: number) => `Le queda más o menos el ${percent} %.`,
  since: '¿Hace cuántos días lo empezaste?',
  days: (n: number) => (n === 1 ? '1 día' : `${n} días`),
  lasts: (n: number) => (n <= 1 ? 'Al paso que vas, se acaba hoy o mañana.' : `Al paso que vas, te dura unos ${n} días más.`),
  pounds: (n: string) => (n === '1' ? '1 libra' : `${n} libras`),
  fair: 'Los consejos salen de guías oficiales de Honduras, Nicaragua, Guatemala, Panamá y Estados Unidos. Si algo no te da confianza, llamá a quien sabe.',
} as const;
