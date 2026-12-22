import type { Has, Kind, Place, When, Who } from '../vitals/vitalsFacts.ts';

/**
 * Everything "Presión y azúcar" says. What a reading means is said so that it is true for whoever holds the phone and for
 * whoever they look after. Every sentence about health comes from a source read before writing it: docs/salud/VITALS.md
 * says which. None is added or changed without reading one.
 */
type Means = {
  /** On the dial, under the number. */
  title: string;
  /** Said out loud, and in large letters. */
  line: string;
  /** Only written. */
  more?: string;
};
const OWN_PILLS = 'Las pastillas de la presión no se dejan ni se cambian sin el médico.';
const OWN_AIR = 'En lugares altos, o con una enfermedad de los pulmones, lo normal puede ser más bajo. Preguntale a tu médico cuál es tu número.';
const NOW = 'Buscá atención ya.';

export const MEANS = {
  'pressure-low': { title: 'Baja', line: 'Sin otras molestias, muchas veces no es problema. Si hay mareo, náuseas, confusión o desmayo, buscá atención.' },
  'pressure-well': { title: 'Está bien', line: 'La presión está bien.' },
  'pressure-well-pregnant': { title: 'Está bien', line: 'Está bien para el embarazo.' },
  'pressure-bit': { title: 'Un poco alta', line: 'Está algo más alta de lo ideal. Medila otros días y llevá los números a la próxima cita.' },
  'pressure-high': { title: 'Alta', line: 'Está alta. Una sola medida no alcanza: medila mañana y noche durante una semana y llevá los números al centro de salud.', more: OWN_PILLS },
  'pressure-high-risk': { title: 'Alta', line: 'Con diabetes, o con una enfermedad del corazón o los riñones, ya es alta desde 130 sobre 80. Llevá los números al médico.', more: OWN_PILLS },
  'pressure-high-pregnant': { title: 'Alta', line: 'En el embarazo esto no espera a la próxima cita: hablá hoy con quien lo controla.' },
  'pressure-danger': { title: 'Muy alta', line: 'Está muy alta. Un minuto de descanso, sin hablar, y la medimos otra vez.' },
  'pressure-danger-again': { title: 'Muy alta', line: 'Sigue muy alta. Aunque no haya molestias, hablá hoy con un médico o andá al centro de salud.', more: OWN_PILLS },
  'pressure-danger-pregnant': { title: 'Muy alta', line: 'En el embarazo y después del parto, esto es una emergencia. Llamá ya o andá al hospital.' },
  'pressure-plain': { title: 'Anotada', line: 'En los niños, lo normal cambia con la edad, el sexo y la estatura. Mostrásela a su médico.' },

  'sugar-least': { title: 'Demasiado baja', line: 'Es una urgencia. Si puede tragar, ya algo dulce: medio vaso de jugo o de gaseosa normal. Y que alguien se quede cerca.', more: 'A quien no responde no se le da nada por la boca.' },
  'sugar-low': { title: 'Baja', line: 'Algo dulce, ya: medio vaso de jugo o de gaseosa normal, o 3 cucharaditas de azúcar o de miel. En 15 minutos la medimos otra vez.', more: 'Nada «sin azúcar». Los niños pequeños necesitan menos: preguntale a su médico cuánto.' },
  'sugar-low-baby': { title: 'Baja', line: 'En un bebé, llamá ya a su médico: necesita otra cantidad de azúcar.' },
  'sugar-well': { title: 'Está bien', line: 'El azúcar está bien.' },
  'sugar-bit': { title: 'Un poco alta', line: 'Está por encima de la meta de la mayoría. Agua en vez de jugo o gaseosa, y seguí anotándola.' },
  'sugar-bit-new': { title: 'Un poco alta', line: 'Está más alta de lo normal. Pedí en el centro de salud la prueba de la diabetes.', more: 'Un aparato de casa no la confirma.' },
  'sugar-bit-pregnant': { title: 'Un poco alta', line: 'En el embarazo la meta es más baja. Llevá los números al próximo control.' },
  'sugar-high': { title: 'Alta', line: 'Está alta. Si pasa seguido, contale a tu médico. Si además hay fiebre o malestar, hablale hoy.', more: 'Las medicinas de la diabetes no se cambian sin el médico.' },
  'sugar-high-new': { title: 'Alta', line: 'Puede ser diabetes, y se confirma con otra prueba. Andá al centro de salud estos días.', more: 'Un aparato de casa no la confirma.' },
  'sugar-high-pregnant': { title: 'Alta', line: 'En el embarazo esto se consulta pronto. Llevá los números a quien lo controla.' },
  'sugar-danger': { title: 'Muy alta', line: 'Está muy alta. Con las manos limpias y secas, medila otra vez. Si se queda en 300 o más, es una emergencia.' },
  'sugar-danger-again': { title: 'Muy alta', line: `Sigue en 300 o más. ${NOW}` },
  'sugar-plain': { title: 'Anotada', line: 'En un bebé, el azúcar la interpreta su médico. Mostrásela.' },

  'heat-cold': { title: 'Demasiado baja', line: 'Menos de 35 es una emergencia. Buscá atención ya y, mientras, mantas secas y calor en el pecho.', more: 'Quitá la ropa mojada. Algo tibio para tomar, si está despierto. Nada de licor.' },
  'heat-well': { title: 'Sin fiebre', line: 'No hay fiebre.' },
  'heat-bit': { title: 'Fiebre', line: 'Bastante líquido y descanso. Si dura más de 2 días, al centro de salud.' },
  'heat-high': { title: 'Fiebre alta', line: 'Bastante líquido y descanso. Si no baja, hablá hoy con un médico.' },
  'heat-danger': { title: 'Fiebre muy alta', line: NOW },
  'heat-bit-pregnant': { title: 'Algo de fiebre', line: 'Bastante líquido y descanso, y medila otra vez en un rato. En el embarazo, 38 o más es una señal de peligro.' },
  'heat-danger-pregnant': { title: 'Fiebre', line: 'En el embarazo y después del parto, 38 o más es una señal de peligro. Buscá atención ya.' },
  'heat-bit-child': { title: 'Fiebre', line: 'Dale bastante líquido. Si juega, come y te sonríe, casi nunca es grave. Si dura más de 2 días, al médico.', more: 'Hasta los 2 años, al médico si dura más de un día.' },
  'heat-high-child': { title: 'Fiebre alta', line: 'Dale bastante líquido y mirá cómo está: si juega, come y te sonríe, casi nunca es grave. Si no tiene ánimo, al médico hoy.', more: 'Un baño tibio ayuda. Nada de hielo, agua fría ni alcohol en la piel.' },
  'heat-danger-child': { title: 'Fiebre muy alta', line: NOW },
  'heat-bit-baby': { title: 'Fiebre', line: 'Dale el pecho o líquido seguido. Con 39 o más, o si dura más de un día, al médico.' },
  'heat-danger-baby': { title: 'Fiebre alta', line: 'Un bebé de menos de un año con 39 o más va ya al médico.' },
  'heat-danger-newborn': { title: 'Fiebre', line: 'Un bebé de hasta 3 meses con fiebre va ya al médico, aunque se vea bien.', more: 'Ninguna medicina sin hablar antes con el médico.' },

  'oxygen-well': { title: 'Está bien', line: 'El oxígeno está bien.' },
  'oxygen-bit': { title: 'Un poco bajo', line: 'Calentá la mano, dejala quieta, y lo medimos otra vez.', more: OWN_AIR },
  'oxygen-high': { title: 'Bajo', line: 'Con la mano tibia y quieta, lo medimos otra vez. Si sigue en 92 o menos, hablá hoy con un médico.', more: OWN_AIR },
  'oxygen-high-again': { title: 'Bajo', line: 'Sigue bajo. Hablá hoy con un médico.', more: OWN_AIR },
  'oxygen-danger': { title: 'Muy bajo', line: 'Medilo otra vez ahora mismo, con la mano tibia. Si sigue en 88 o menos, buscá atención ya.' },
  'oxygen-danger-again': { title: 'Muy bajo', line: `Sigue muy bajo. ${NOW}` },
} satisfies Record<string, Means>;
export type MeaningKey = keyof typeof MEANS;
export const meansOf = (key: MeaningKey): Means => MEANS[key];

/** With any of these nobody waits, whatever the number says. */
export const SIGNS = {
  pressure: ['Dolor en el pecho', 'Falta de aire', 'Dolor de espalda', 'Una parte dormida o sin fuerza', 'Cambios en la vista', 'Dificultad para hablar'],
  pregnant: ['Un dolor de cabeza muy fuerte', 'Cambios en la vista', 'Dolor de panza o de pecho', 'Mucha hinchazón', 'Falta de aire'],
  faint: ['Confusión o mucho sueño', 'No puede tragar', 'No responde'],
  acid: ['Vómitos, y no retiene nada', 'Le cuesta respirar', 'El aliento le huele a fruta'],
  fever: ['Confusión, o no despierta bien', 'Le cuesta respirar', 'Labios o uñas morados', 'Cuello duro, o un dolor de cabeza muy fuerte', 'Convulsión'],
  air: ['Labios, cara o uñas azulados', 'Falta de aire', 'Dolor en el pecho', 'El corazón muy acelerado'],
} satisfies Record<string, readonly string[]>;
export type SignsKey = keyof typeof SIGNS;

/** What tells one thing from another in what they say. The first list that has a word of theirs wins. */
export const HEARD = {
  kinds: {
    pressure: ['presion', 'tension', 'arterial', 'sistolica', 'diastolica'], sugar: ['azucar', 'glucosa', 'glucemia', 'glicemia', 'glucometro'],
    heat: ['fiebre', 'temperatura', 'calentura', 'grados', 'termometro'], oxygen: ['oxigeno', 'saturacion', 'saturando', 'satura', 'oximetro'],
  } satisfies Record<Kind, readonly string[]>,
  when: { other: ['dormir', 'acostar*'], before: ['ayuna*', 'antes'], after: ['despues'] } satisfies Record<When, readonly string[]>,
  place: { armpit: ['axila*', 'sobaco*'], mouth: ['boca', 'lengua'], forehead: ['frente'], ear: ['oido*', 'oreja*'], rectal: ['recto', 'rectal', 'colita'] } satisfies Record<Place, readonly string[]>,
};

/** What they answer to "did I hear well?". A no anywhere in it is a no. */
export const ANSWERS = { no: ['no', 'mal', 'incorrecto', 'corregir', 'corregilo', 'equivocado'], yes: ['si', 'correcto', 'exacto', 'eso', 'guardar', 'guardalo', 'guardala', 'dale', 'bien', 'ok', 'aja'] } as const;

export const KIND_WORDS: Record<Kind, { name: string; unit: string; /** What is asked for. */ ask: string; example: string }> = {
  pressure: { name: 'Presión', unit: 'mmHg', ask: 'Decime los dos números', example: '«ciento veintiocho sobre ochenta y dos»' },
  sugar: { name: 'Azúcar', unit: 'mg/dL', ask: 'Decime el número', example: '«ciento diez, en ayunas»' },
  heat: { name: 'Fiebre', unit: '°C', ask: 'Decime cuánto marca', example: '«treinta y ocho y medio, en la axila»' },
  oxygen: { name: 'Oxígeno', unit: '%', ask: 'Decime el número', example: '«noventa y siete de oxígeno»' },
};

export const WHO_WORDS: Record<Who, string> = { adult: 'De 13 años o más', pregnant: 'Embarazada, o dio a luz este año', child: 'De 1 a 12 años', baby: 'Bebé de 3 a 12 meses', newborn: 'Bebé de hasta 3 meses' };
export const HAS_WORDS: Record<Has, string> = { diabetes: 'Diabetes', heart: 'Corazón o riñones' };
export const WHEN_WORDS: Record<When, string> = { before: 'En ayunas o antes de comer', after: '2 horas después de comer', other: 'Otra hora' };
/** The same, beside a number. */
export const WHEN_NOTES: Record<When, string> = { before: 'antes de comer', after: 'después de comer', other: 'a otra hora' };
export const PLACE_WORDS: Record<Place, string> = { armpit: 'Axila', mouth: 'Boca', forehead: 'Frente', ear: 'Oído', rectal: 'Recto' };

/** How each one is measured well, a sentence at a time. For the pressure, the phone goes through them with whoever measures. */
export const HOW: Record<Kind, readonly string[]> = {
  pressure: ['Primero al baño. Y media hora sin café, cigarro, licor ni ejercicio.', 'La espalda apoyada, los pies en el suelo, las piernas sin cruzar.', 'El brazo sin ropa, sobre la mesa, a la altura del corazón.'],
  sugar: ['Las manos lavadas con agua y jabón, y bien secas.', 'Sacudí la mano para que baje la sangre.', 'El pinchazo, a un lado de la yema y no en el centro.', 'La aguja es de una sola persona, y de una sola vez.'],
  heat: ['Media hora después de comer, de fumar o de tomar algo frío o caliente.', 'En la axila: la punta en el centro y el brazo pegado al cuerpo.', 'Esperá el pitido, o 5 minutos.', 'Lavá el termómetro antes y después.'],
  oxygen: ['La mano tibia, quieta y más abajo que el corazón.', 'Sin esmalte en ese dedo.', 'Esperá a que el número deje de cambiar.'],
};

export const DENGUE = {
  title: '¿Puede ser dengue?',
  lines: ['Para la fiebre, solo acetaminofén. Nada de aspirina ni de ibuprofeno.', 'Lo delicado empieza cuando la fiebre se va. En esos 2 días, al hospital si hay dolor de panza, vómitos, sangre en la nariz o las encías, o mucho cansancio.'],
};

export const VITALS = {
  title: 'Presión y azúcar',
  line: 'Decime el número y te digo qué significa. Todo queda en tu teléfono.',
  /** For whoever listens to the page. */
  said: { pressure: (upper: string, lower: string) => `${upper} sobre ${lower}`, sugar: (n: string) => `${n} de azúcar`, heat: (n: string) => `${n} grados`, oxygen: (n: string) => `${n} de oxígeno`, beyond: { HI: 'El azúcar en más de 600', LO: 'El azúcar demasiado baja para medirla' } },
  tap: (ask: string, example: string) => `Tocá el micrófono. ${ask}: ${example}.`,
  listening: 'Te escucho…', enough: 'Ya está', speak: 'Decir el número', type: 'Escribirlo', withMe: 'Medirla paso a paso', how: 'Cómo se mide bien',
  isIt: '¿Oí bien?', isItTyped: '¿Está bien?', sayIt: 'Decí «sí» o «no», o tocá abajo.', sayAgain: 'Decímelo otra vez.', whose: 'Antes de decirte qué significa: ¿de quién es?', yes: 'Sí, guardar', no: 'Corregir',
  other: 'Me falta el número de abajo', unheard: 'No oí un número que pueda ser. Decilo otra vez, despacio, o escribilo.',
  when: '¿Cuándo la mediste?', where: '¿Dónde la mediste?',
  erase: 'Borrar', next: 'Listo',
  beyond: '¿El aparato no da un número?', beyonds: { HI: 'Dice «HI»', LO: 'Dice «LO»' }, beyondNote: '«HI» es más de 600. «LO» es demasiado baja para medirla.',
  last: (when: string) => `La última: ${when}`,
  none: 'Todavía no hay ninguna.',
  me: 'Yo', add: 'Otra persona',
  done: 'Listo', again: (minutes: number) => (minutes === 1 ? 'Medir otra vez en 1 minuto' : `Medir otra vez en ${minutes} minutos`), againNow: 'Medir otra vez',
  call: (number: string) => `Llamar ${number}`, signs: (number: string) => `Llamá al ${number} si hay algo de esto:`,
  hospitals: 'Hospital cerca', hospital: 'hospital', centres: 'Dónde atenderse cerca', centre: 'centro de salud',
  ate: 'Ya comió algo dulce', skip: 'Medir ya', stop: 'Dejarlo',
  waiting: { again: 'Un minuto, sin hablar', rest: 'Descanso, sin hablar', sweet: 'Quince minutos. Te aviso aunque guardés el teléfono.' },
  waited: { again: 'Ya pasó el minuto. Medila otra vez y decime el número.', rest: 'Ya descansaste. Apretá el botón del aparato, sin moverte ni hablar, y decime los dos números.', sweet: 'Ya pasaron 15 minutos. Medila otra vez.' },
  remindSweet: '15 minutos: medí el azúcar otra vez', remindSweetBody: 'Si sigue en menos de 70, otra vez algo dulce.',
  first: 'La primera. En un minuto, la segunda.', firstMore: 'Dos medidas dicen más que una: guardo el promedio.', second: 'Decime la segunda', average: (n: number) => `Promedio de ${n}`,
  step: (n: number, of: number) => `${n} de ${of}`, onward: 'Ya está', rested: 'Ya descansé',
  history: 'Cómo va', people: 'De quién es', paper: 'Hoja de medidas', week: 'Una semana para el doctor',
  weekLine: 'Mañana y noche, durante 7 días. Así la pide la Asociación Americana del Corazón antes de una cita.', weekStart: 'Empezar mañana', weekGoes: (done: number, of: number) => `${done} de ${of}`, weekReady: 'Ya están. Llevá la hoja al médico.', weekStop: 'Dejar la semana', weekStopAsk: '¿Dejar la semana? Lo que mediste se queda.',
  morning: 'Mañana', night: 'Noche', remindWeek: { morning: 'Buenos días. Antes de las pastillas y del desayuno, la presión.', night: 'Antes de dormir, la presión.' },
  notDiagnosis: 'No es un diagnóstico. Los límites son de la OPS, la Asociación Americana del Corazón y los CDC. Si tu médico te dio otros, valen los suyos.',
  periods: { week: '7 días', month: '30 días', all: 'Todo' },
  averages: { all: 'Promedio', morning: 'En la mañana', night: 'En la noche', before: 'En ayunas o antes de comer', after: 'Después de comer', other: 'A otra hora', highest: 'La más alta', lowest: 'El más bajo' },
  limits: { high: (n: string) => `Alta desde ${n}`, over: (n: string) => `Meta: menos de ${n}`, under: (n: string) => `Menos de ${n} es poco`, fever: (n: string) => `Fiebre desde ${n}` }, measured: (n: number) => (n === 1 ? '1 medida' : `${n} medidas`),
  remove: 'Borrar', removeAsk: '¿Borrar esta medida?',
  peopleLine: 'Lo que es alto para una persona no lo es para otra.', formLine: 'Con esto sé qué es alto y qué no.', change: 'Cambiar', nameMine: 'Tu nombre, si querés que salga en la hoja',
  pulse: (n: number) => `Pulso ${n}`, nonePeriod: 'En estos días no hay ninguna.', hollow: 'Los puntos huecos son después de comer.', more: 'Ver más', weekOf: (day: string) => `Semana del ${day}`, andMore: (n: number) => `Y ${n} más en la hoja completa.`,
  measureNow: 'Medirla ahora', weekLit: 'hecha', weekNot: 'falta', weekHow: 'Cada vez, dos medidas con un minuto entre una y otra: te las voy pidiendo.', remindWeekBody: 'Abrí Yavaya y la medimos paso a paso.',
  name: 'Nombre', namePlaceholder: 'Mamá, don Julio…', needName: 'Poné un nombre.', who: 'Edad', has: '¿Tiene alguna de estas?', hasHint: 'Cambia desde dónde es alta.', save: 'Guardar', removePerson: 'Quitar', removePersonAsk: (name: string) => `¿Quitar a ${name} y todas sus medidas?`,
  tell: 'Contarle a alguien', message: (who: string, what: string, title: string) => `${who}: ${what} (${title.toLowerCase()}).`,
  heading: 'Medidas para el doctor', made: (day: string) => `Hecha en el teléfono con Yavaya el ${day}. Son medidas de casa, sin diagnóstico.`,
  columns: { day: 'Día', hour: 'Hora', number: 'Medida', note: 'Nota' }, takes: 'Medicinas', nothing: 'Todavía no hay medidas para poner aquí.', share: 'Mandar o guardar', printIt: 'Imprimir',
};
