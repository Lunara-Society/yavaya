/**
 * "Practicá la entrevista": the questions people are asked for work here, what each one is really after, and how to build an
 * answer. Whoever interviews says "usted"; Yavaya, at your side, says "vos". The laws come from docs/trabajo/HIRING-RIGHTS.md.
 */

export type JobKind = 'shop' | 'food' | 'house' | 'site' | 'office' | 'calls' | 'road' | 'first';
export type Question = {
  id: string;
  /** Said out loud by the phone. */
  ask: string;
  wants: string;
  /** What a good answer has, in order. They say themselves whether theirs had it. */
  steps: readonly string[];
  example: string;
  /** It asks for something that happened. */
  story?: boolean;
  /** A short answer is a good one. */
  brief?: boolean;
};

const EVERYBODY: readonly Question[] = [
  {
    id: 'you', ask: 'Cuénteme un poco de usted.', wants: 'Quieren saber quién sos para el trabajo, no toda tu vida.',
    steps: ['Qué has hecho o estudiado', 'Qué te sale bien', 'Qué buscás'],
    example: 'Me llamo Ana. Trabajé dos años en la pulpería de mi tía, atendiendo y cobrando. Soy puntual y me gusta tratar con la gente. Busco un lugar donde quedarme y aprender más.',
  },
  {
    id: 'why', ask: '¿Por qué quiere trabajar con nosotros?', wants: 'Quieren ver que te interesa este lugar, y no cualquiera.',
    steps: ['Algo que sepás de ellos', 'En qué les ayudás', 'Qué querés aprender'],
    example: 'Compro aquí desde hace años y siempre me han atendido bien. Sé tratar con clientes y manejar la caja. Me gustaría aprender cómo se hace en una tienda grande.',
  },
  {
    id: 'best', ask: '¿Qué es lo que mejor hace?', wants: 'Quieren una cosa verdadera, con su prueba.', story: true,
    steps: ['Una cosa que hacés bien', 'Una vez que la hiciste', 'Cómo terminó'],
    example: 'Soy ordenada. Cuando llegué a la bodega nadie encontraba nada. En una semana le puse etiqueta a todo, y desde entonces los pedidos salían en la mitad del tiempo.',
  },
  {
    id: 'weak', ask: '¿Qué es lo que más le cuesta?', wants: 'Quieren ver que te conocés y que ya lo estás mejorando.',
    steps: ['Algo verdadero, que no sea lo principal del puesto', 'Qué hacés para mejorarlo'],
    example: 'Me costaba hablar delante de mucha gente. Empecé a dar los avisos en mi grupo de la iglesia, y ahora ya no me da miedo.',
  },
  {
    id: 'problem', ask: 'Cuénteme de un problema que tuvo y cómo lo resolvió.', wants: 'Quieren saber qué hacés cuando algo sale mal.', story: true,
    steps: ['Qué pasó', 'Qué hiciste vos', 'Cómo terminó'],
    example: 'Un día se fue la luz con el restaurante lleno. Busqué velas, expliqué mesa por mesa y serví lo que no necesitaba cocina. Nadie se fue molesto.',
  },
  {
    id: 'left', ask: '¿Por qué dejó su último trabajo?', wants: 'Quieren saber si te vas a quedar, y cómo hablás de los demás.', brief: true,
    steps: ['La verdad, corta', 'Sin hablar mal de nadie', 'Qué buscás ahora'],
    example: 'El contrato era por temporada y terminó en diciembre. Aprendí mucho ahí. Ahora busco algo fijo.',
  },
  {
    id: 'when', ask: '¿Qué días y a qué horas puede trabajar?', wants: 'Quieren una respuesta clara.', brief: true,
    steps: ['Qué días y horas sí podés', 'Lo que no podés, dicho hoy y no después', 'Cómo llegás'],
    example: 'De lunes a sábado, desde las siete. Los domingos no puedo. Vivo a veinte minutos en bus.',
  },
  {
    id: 'pay', ask: '¿Cuánto quiere ganar?', wants: 'Quieren saber si les alcanza. Averiguá antes cuánto se paga.', brief: true,
    steps: ['El salario mínimo y lo que pagan otros, averiguado antes', 'Un rango, no un solo número', 'Preguntar qué más incluye'],
    example: 'Averigüé cuánto se paga por este puesto en la zona, y eso me parece justo. ¿Qué más incluye, además del salario?',
  },
  {
    id: 'ask', ask: '¿Tiene alguna pregunta para nosotros?', wants: 'Preguntar muestra interés. Un «no» se queda corto.', brief: true,
    steps: ['Cómo es un día normal en el puesto', 'Qué esperan de vos en el primer mes', 'Cuándo van a decidir'],
    example: 'Sí. ¿Cómo es un día normal en este puesto? ¿Y cuándo van a tomar la decisión?',
  },
];

/** Two questions of each kind of work. */
export const OF_THE_JOB: Readonly<Record<JobKind, readonly [Question, Question]>> = {
  shop: [
    {
      id: 'angry', ask: 'Un cliente está enojado y le levanta la voz. ¿Qué hace?', wants: 'Quieren ver calma.',
      steps: ['Escuchar sin interrumpir', 'Disculparte y buscar la solución', 'Avisar a quien manda, si no podés resolverlo'],
      example: 'Lo escucho sin interrumpir, le pido disculpas y le pregunto qué necesita. Si lo puedo resolver, lo resuelvo ahí mismo. Si no, llamo a la encargada.',
    },
    {
      id: 'looking', ask: 'Una persona le dice: solo estoy viendo. ¿Cómo le ayuda a comprar?', wants: 'Quieren ver que ayudás sin perseguir a nadie.',
      steps: ['Saludar y dejarla mirar', 'Una pregunta sencilla', 'Mostrar dos opciones, no diez'],
      example: 'Le digo que con gusto y que estoy cerca. Al rato le pregunto para quién es, y le enseño dos cosas que le pueden servir.',
    },
  ],
  food: [
    {
      id: 'rush', ask: 'El lugar está lleno, faltó un compañero y un pedido salió mal. ¿Qué hace primero?', wants: 'Quieren ver que sabés qué va primero.',
      steps: ['Decidir qué va primero', 'Avisar al cliente y a la cocina', 'Pedir ayuda a tiempo'],
      example: 'Primero corrijo el pedido que salió mal y le digo al cliente cuánto va a tardar. Después pido que alguien cubra las mesas de quien faltó.',
    },
    {
      id: 'clean', ask: '¿Cómo cuida que la comida sea segura?', wants: 'Quieren ver costumbres, no teoría.',
      steps: ['Manos limpias siempre', 'Lo crudo aparte de lo cocido', 'Fechas y frío'],
      example: 'Me lavo las manos antes de tocar comida, uso una tabla para la carne cruda y otra para las verduras, y todos los días reviso las fechas.',
    },
  ],
  house: [
    {
      id: 'care', ask: '¿Ha cuidado niños o personas mayores? Cuénteme.', wants: 'Quieren saber si pueden confiarte a alguien suyo.', story: true,
      steps: ['A quién y cuánto tiempo', 'Qué hacías cada día', 'Una vez que tuviste que resolver algo'],
      example: 'Cuidé a mi abuela tres años. Le daba sus medicinas a la hora, cocinaba sin sal y la acompañaba al control. Una vez se cayó, y llamé de inmediato a la ambulancia.',
    },
    {
      id: 'broke', ask: 'Se le quiebra algo de la casa y nadie lo vio. ¿Qué hace?', wants: 'Quieren ver honradez.',
      steps: ['Decirlo el mismo día', 'Explicar cómo fue', 'Preguntar cómo lo arreglan'],
      example: 'Lo digo ese mismo día. Explico cómo pasó y pregunto cómo prefieren arreglarlo. Prefiero que lo sepan por mí.',
    },
  ],
  site: [
    {
      id: 'tools', ask: '¿Qué herramientas sabe usar?', wants: 'Quieren saber desde qué día les servís.',
      steps: ['Las que usás bien', 'Qué has hecho con ellas', 'Cuál querés aprender'],
      example: 'Esmeriladora, taladro y nivel láser. Con eso hice los pisos de tres casas. Me gustaría aprender a soldar.',
    },
    {
      id: 'unsafe', ask: 'Ve que algo no es seguro, pero le piden que siga. ¿Qué hace?', wants: 'Quieren a alguien que cuide a los demás y a sí mismo.',
      steps: ['Parar', 'Decírselo al encargado', 'Proponer cómo hacerlo seguro'],
      example: 'Paro y se lo digo al encargado. Un andamio mal puesto se arregla en diez minutos. Una caída, no.',
    },
  ],
  office: [
    {
      id: 'short', ask: 'Al cerrar la caja falta dinero. ¿Qué hace?', wants: 'Quieren ver honradez y orden.',
      steps: ['Contar otra vez', 'Avisar de inmediato, sin tapar nada', 'Revisar las facturas del día'],
      example: 'Cuento otra vez. Si sigue faltando, aviso en ese momento y reviso las facturas del día una por una. No lo pongo de mi bolsa sin decir nada.',
    },
    {
      id: 'computer', ask: '¿Qué programas de computadora sabe usar?', wants: 'Quieren saber para qué los has usado.', brief: true,
      steps: ['Los que usás bien', 'Para qué los has usado', 'Cuál estás aprendiendo'],
      example: 'Word y Excel. En Excel llevé el inventario de una ferretería con cuatrocientos productos. Ahora estoy aprendiendo a hacer gráficos.',
    },
  ],
  calls: [
    {
      id: 'calls', ask: '¿Por qué le gustaría atender llamadas?', wants: 'Quieren a alguien que no se vaya al mes.',
      steps: ['Qué te gusta de ayudar a la gente', 'Cómo mantenés la calma', 'Que conocés el horario'],
      example: 'Me gusta resolverle el problema a alguien y que cuelgue tranquilo. Trabajé en la ventanilla de una clínica, con gente preocupada todo el día. El horario de noche me sirve.',
    },
    {
      id: 'fast', ask: 'Una persona habla muy rápido y no le entiende. ¿Qué hace?', wants: 'Quieren ver que preguntás en vez de adivinar.',
      steps: ['Pedir que repita, con amabilidad', 'Repetir lo que entendiste', 'No adivinar'],
      example: 'Le pido con amabilidad que me lo repita más despacio. Después le repito lo que entendí, para estar seguros antes de hacer nada.',
    },
  ],
  road: [
    {
      id: 'licence', ask: '¿Qué licencia tiene y hace cuánto maneja?', wants: 'Quieren datos claros.', brief: true,
      steps: ['Tipo de licencia, y si está al día', 'Qué has manejado y cuánto tiempo', 'Si has tenido accidentes, la verdad'],
      example: 'Tengo licencia para camión liviano y vence en dos años. Manejo desde hace seis, cuatro de ellos repartiendo. Nunca he tenido un accidente.',
    },
    {
      id: 'late', ask: 'Va tarde con una entrega y está lloviendo fuerte. ¿Qué hace?', wants: 'Quieren ver que avisás, y que no corrés.',
      steps: ['Avisar antes de que pregunten', 'Manejar despacio igual', 'Dar una hora nueva'],
      example: 'Llamo al cliente antes de que él me llame y le doy una hora nueva. Sigo despacio: llegar tarde se perdona, un choque no.',
    },
  ],
  first: [
    {
      id: 'noexp', ask: 'No tiene experiencia. ¿Por qué le daríamos el puesto?', wants: 'No es una trampa: quieren ver ganas, y algo que ya sepás hacer.', story: true,
      steps: ['Algo que hacés en tu casa, colegio o comunidad', 'Qué aprendiste ahí', 'Una vez que aprendiste algo rápido'],
      example: 'Es verdad que sería mi primer empleo. Pero llevo tres años vendiendo los tamales de mi mamá: sé cobrar, tratar con la gente y levantarme temprano. A usar la caja aprendí en un día.',
    },
    {
      id: 'useful', ask: '¿Qué ha hecho fuera de un trabajo que le sirva para este?', wants: 'Quieren verte haciendo algo de principio a fin.', story: true,
      steps: ['Qué hiciste', 'Con quién y cuánto tiempo', 'Cómo terminó'],
      example: 'En el colegio organicé la venta para la excursión. Éramos ocho. Yo llevaba las cuentas, y en dos meses juntamos todo.',
    },
  ],
};

export const QUESTIONS: Readonly<Record<string, Question>> = Object.fromEntries([...EVERYBODY, ...Object.values(OF_THE_JOB).flat()].map((question) => [question.id, question]));

/** What helps an answer, as it is said. A star stands for any ending: "trabaj*" is "trabajaba" and "trabajé". Without accents. */
export const HELPS = {
  story: ['una vez', 'por ejemplo', 'un dia', 'en una ocasion', 'cuando trabaj*', 'cuando estaba', 'cuando llegue', 'cuando empece', 'me toco', 'el ano pasado', 'el mes pasado', 'la semana pasada', 'en mi casa', 'en el colegio', 'en la escuela', 'en mi comunidad', 'en la iglesia', 'en mi trabajo anterior'],
  did: ['aprendi', 'vendi', 'atendi', 'organice', 'ayude', 'arregle', 'cocine', 'limpie', 'maneje', 'cuide', 'resolvi', 'hice', 'trabaje', 'ensene', 'cobre', 'repare', 'construi', 'sembre', 'lleve', 'termine', 'empece', 'avise', 'propuse', 'entregue', 'prepare', 'revise', 'conte', 'llame', 'pedi', 'puse', 'abri', 'cambie', 'estudie', 'busque', 'explique', 'servi', 'corte', 'pinte', 'instale'],
  ended: ['al final', 'logre', 'logramos', 'quedo', 'quedaron', 'gracias a eso', 'desde entonces', 'mejoro', 'me felicit*', 'salio bien', 'se resolvio', 'nadie se fue', 'ahora ya'],
  asks: ['como es', 'como seria', 'cuando va*', 'cuando empez*', 'que espera*', 'cual*', 'cuantas personas', 'con quien', 'hay capacitacion', 'que sigue', 'quien seria'],
} as const;

/** What gets in the way of one. */
export const HINDERS = {
  blame: ['mal jefe', 'mi jefe era', 'mi jefa era', 'me trataban mal', 'me trataba mal', 'me explotaban', 'no me pagaban', 'no me pago', 'me caia mal', 'problemas con mi jefe', 'problemas con mi jefa', 'problemas con el jefe', 'problemas con la jefa', 'me pelee', 'pelee con', 'mal ambiente', 'era un desorden'],
  down: ['no tengo experiencia', 'no se nada', 'no se hacer', 'no soy bueno', 'no soy buena', 'nunca he trabajado', 'no he trabajado', 'no tengo estudios', 'no estudie', 'no sirvo'],
  no: ['no gracias', 'ninguna', 'ningunas', 'no tengo preguntas', 'no tengo ninguna', 'todo claro', 'esta bien asi', 'creo que no'],
} as const;

/** Words that fill a silence. `after` and `not` tell them from the same word when it means something: "este trabajo", "la verdad". */
export const FILLERS: ReadonlyArray<{ word: string; after?: readonly string[]; not?: readonly string[] }> = [
  { word: 'este', after: ['yo', 'me', 'pues', 'este', 'la', 'el', 'los', 'las', 'un', 'una', 'y', 'porque', 'tambien', 'entonces', 'bueno', 'como', 'mi', 'mis', 'no', 'si', 'en', 'con'] },
  { word: 'o sea' }, { word: 'como que' }, { word: 'pues' }, { word: 'eh' }, { word: 'em' }, { word: 'mmm' }, { word: 'vea' },
  { word: 'verdad', not: ['la', 'es', 'de', 'era', 'toda', 'mi', 'una'] },
];
export const NUMBERS = ['dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieci*', 'veint*', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa', 'cien', 'ciento', 'doscient*', 'trescient*', 'cuatrocient*', 'quinient*', 'mil'];

export type Help = keyof typeof HELPS | 'number';
export type Hinder = keyof typeof HINDERS | 'short' | 'long' | 'fast' | 'filler' | 'story';

export const INTERVIEW = {
  title: 'Practicá la entrevista',
  line: 'El teléfono te hace las preguntas. Contestás en voz alta y te dice qué mejorar. Nadie más te oye.',
  scene: 'Un metrónomo dorado: marca el ritmo tranquilo de una buena respuesta',
  breathe: 'Tomá aire', breatheLine: 'El péndulo te marca un ritmo tranquilo.',
  job: '¿Para qué trabajo?',
  jobs: [
    { value: 'shop', label: 'Tienda o ventas' }, { value: 'food', label: 'Cocina o restaurante' }, { value: 'house', label: 'Casa o cuidado' }, { value: 'site', label: 'Construcción o taller' },
    { value: 'office', label: 'Oficina, caja o bodega' }, { value: 'calls', label: 'Call center' }, { value: 'road', label: 'Chofer o reparto' }, { value: 'first', label: 'Mi primer trabajo' },
  ] as ReadonlyArray<{ value: JobKind; label: string }>,
  start: 'Empezar la entrevista',
  again: 'Otra entrevista',
  count: (n: number, of: number) => `Pregunta ${n} de ${of}`,
  hear: 'Oír la pregunta', hush: 'Callar', say: 'Contestar en voz alta', enough: 'Ya terminé', next: 'La que sigue', finish: 'Terminar',
  waiting: 'Tomate tu tiempo. Cuando estés, tocá el micrófono.',
  listening: 'Te escucho', pauses: 'Podés hacer pausas.',
  help: 'Ayudame a contestar', helpShut: 'Esconder',
  build: 'Una buena respuesta tiene',
  sample: 'Por ejemplo', hearSample: 'Oírlo',
  yours: 'Lo que dijiste',
  didYou: '¿Lo dijiste? Marcalo',
  write: 'Tu respuesta', writeHint: 'Decila en voz alta primero. Después escribila aquí.', look: 'Revisarla',
  cannot: 'Este teléfono no puede escribir lo que decís. Contestá en voz alta igual, y después escribí tu respuesta.',
  pace: 'palabras por minuto',
  words: (n: number) => (n === 1 ? 'palabra' : 'palabras'),
  calm: 'Buen ritmo',
  hurried: 'Vas rápido',
  good: {
    story: 'Contaste algo que pasó. Eso se recuerda.',
    number: 'Diste un número. Así se cree más.',
    did: 'Dijiste lo que hiciste vos.',
    ended: 'Contaste cómo terminó.',
    asks: 'Preguntaste. Muestra interés.',
    none: 'Ya la dijiste en voz alta una vez. La segunda sale mejor.',
  } as Readonly<Record<Help | 'none', string>>,
  better: {
    blame: 'Puede ser toda la verdad, pero en la entrevista contá qué buscás ahora, sin hablar mal de nadie.',
    down: 'Decí también lo que sí tenés: qué hacés en tu casa, en el colegio o en tu comunidad.',
    no: 'Preguntá siempre algo. Cómo es un día normal, o cuándo van a decidir.',
    short: 'Contá un poco más: una cosa que hiciste y cómo terminó.',
    story: 'Agregá algo que pasó de verdad. Empezá con «una vez».',
    long: 'Es larga. Quedate con lo principal y dejá que pregunten.',
    fast: 'Respirá entre una idea y otra. Más despacio se te entiende mejor.',
    filler: 'Cuando no sepás cómo seguir, hacé silencio. Un silencio corto se oye seguro.',
  } as Readonly<Record<Hinder, string>>,
  filler: (word: string, times: number) => `Dijiste «${word}» ${times} veces.`,
  done: 'Terminaste',
  doneLine: (n: number) => (n === 1 ? 'Contestaste una pregunta en voz alta. La próxima, en la entrevista, ya no va a ser la primera vez.' : `Contestaste ${n} preguntas en voz alta. En la entrevista ya no va a ser la primera vez.`),
  nothing: 'No contestaste ninguna. Cuando querás, probá con una sola.',
  most: 'Para la próxima',
  parts: (n: number, of: number) => `${n} de ${of} partes`,
  unanswered: 'Sin contestar',
  answered: (of: number) => `de ${of} preguntas, en voz alta`,
  before: 'Antes de ir',
  list: [
    { id: 'early', text: 'Mirá cómo llegar, y salí con tiempo para estar diez minutos antes.' },
    { id: 'copies', text: 'Llevá dos copias de tu hoja de vida.' },
    { id: 'know', text: 'Averiguá qué hace el lugar y cuánto se paga por ese puesto.' },
    { id: 'tell', text: 'Decile a alguien la dirección exacta y a qué hora volvés, y compartile tu ubicación.' },
    { id: 'place', text: 'Si es en una casa o un hotel, o cambian el lugar a última hora, no vayás sola ni solo.' },
    { id: 'papers', text: 'No pagués nada ni entregués copias de tus documentos en la primera cita.' },
  ],
  cv: 'Hacer mi hoja de vida',
  trick: 'La oferta me llegó por mensaje: ¿será verdad?',
  rights: 'Lo que no te pueden pedir',
  rightsIn: (country: string) => `Esto dice la ley en ${country}.`,
  country: '¿En qué país es el trabajo?',
  unknown: (country: string) => `Todavía no confirmamos qué dice la ley en ${country}. Preguntá en la oficina de trabajo del gobierno.`,
  report: 'Si te pasa, podés denunciarlo en el Ministerio de Trabajo. Guardá el aviso o los mensajes.',
  lawyer: 'Es información, no el consejo de un abogado. Revisado en diciembre de 2026.',
  fair: 'Lo mira un teléfono con reglas sencillas: no sabe si lo que dijiste es verdad ni cómo te vestiste. Practicá también con alguien de confianza.',
  voice: 'Tu voz la pasa a letras el servicio de voz de tu teléfono. Yavaya no la oye ni la guarda.',
} as const;

export type Right = { say: string; law: string };
const MONEY = 'Dinero para darte el trabajo.';
const PREGNANT = 'Una prueba de embarazo.';
const HIV = 'Una prueba de VIH.';
/** By the country's two letters. Every line was read in the law itself: docs/trabajo/HIRING-RIGHTS.md. A country without lines has none confirmed. */
export const RIGHTS: Readonly<Record<string, readonly Right[]>> = {
  gt: [
    { say: MONEY, law: 'Código de Trabajo, artículo 62, inciso b' },
    { say: 'Que seás de un sexo, una raza, una etnia o un estado civil. El aviso no lo puede exigir sin un permiso especial.', law: 'Código de Trabajo, artículo 151, inciso a' },
    { say: 'Y no pueden tratarte distinto por ser soltera, casada o tener familia a tu cargo.', law: 'Código de Trabajo, artículo 151, inciso b' },
    { say: 'Una prueba de embarazo, ni preguntarte si estás embarazada: así entiende la ley el Ministerio de Trabajo.', law: 'Carta del Ministerio citada por Human Rights Watch, 2002' },
  ],
  hn: [
    { say: MONEY, law: 'Código del Trabajo, artículo 96, número 2' },
    { say: PREGNANT, law: 'Ley de Igualdad de Oportunidades para la Mujer, artículo 46' },
    { say: 'Que seás de un sexo, una edad, una religión o un estado civil. El aviso no lo puede exigir sin un permiso especial.', law: 'Ley de Igualdad de Oportunidades para la Mujer, artículo 55' },
  ],
  sv: [
    { say: 'Dinero o regalos para darte el trabajo.', law: 'Código de Trabajo, artículo 30, número 2' },
    { say: PREGNANT, law: 'Código de Trabajo, artículo 30, número 13' },
    { say: HIV, law: 'Código de Trabajo, artículo 30, número 14' },
  ],
  ni: [
    { say: PREGNANT, law: 'Ley 648, artículo 19, número 3' },
    { say: 'Que seás hombre o mujer. El sexo no puede ser requisito de la oferta.', law: 'Ley 648, artículo 19, número 5' },
    { say: 'Dinero, si es una agencia de empleo: le cobra a la empresa, nunca a vos.', law: 'Acuerdo Ministerial JCHG-004-04-07, artículo 7' },
  ],
  cr: [
    { say: MONEY, law: 'Código de Trabajo, artículo 70, inciso b' },
    { say: PREGNANT, law: 'Código de Trabajo, artículo 70, inciso k' },
    { say: HIV, law: 'Código de Trabajo, artículo 70, inciso j' },
    { say: 'Y no pueden descartarte por edad, etnia, sexo, religión, raza, orientación sexual, estado civil, opinión política, discapacidad o situación económica.', law: 'Código de Trabajo, artículo 404' },
  ],
  pa: [
    { say: MONEY, law: 'Código de Trabajo, artículo 138, número 3' },
    { say: 'Una edad. Ningún aviso de empleo puede exigirla.', law: 'Ley 11 de 2005, artículo 2' },
    { say: 'Una prueba de embarazo o tu estado civil: es discriminación contra la mujer.', law: 'Decreto Ejecutivo 53 de 2002, artículo 38' },
    { say: 'Y no pueden descartarte por raza, nacimiento, discapacidad, clase social, sexo, religión o ideas políticas.', law: 'Ley 11 de 2005, artículo 1' },
  ],
};
