import type { Lookup } from './lookup.ts';

/** "Leeme este papel": what the screen says, and the words it looks for on a paper. */
export const READ = {
  title: 'Leeme este papel',
  line: 'Una receta, una carta, un recibo, una caja. El teléfono te lo lee en voz alta.',
  point: 'Poné el papel entero dentro del marco, con buena luz y sin sombra.',
  take: 'Leer este papel',
  pick: 'Elegir una foto',
  torch: 'Linterna',
  working: 'Buscando las letras…',
  noLetters: 'No encontré letras. Probá con más luz, más cerca, y sin mover el teléfono.',
  failed: 'No se pudo leer esa foto. Probá con otra.',
  denied: 'Para ver el papel, Yavaya necesita permiso para usar la cámara. Mientras tanto, podés elegir una foto.',
  old: 'Para esto tenés que instalar la última versión de Yavaya.',
  paper: 'El papel. Tocá un renglón para oírlo.',
  play: 'Leer en voz alta',
  pause: 'Parar',
  previous: 'Lo de antes',
  skip: 'Lo que sigue',
  slower: 'Más despacio',
  normal: 'Velocidad normal',
  bigger: 'Letra grande',
  smaller: 'Letra normal',
  send: 'Enviar lo que dice',
  another: 'Leer otro papel',
  noVoice: 'Tu teléfono no pudo leer en voz alta. Buscá «Texto a voz» en Ajustes y bajá la voz en español. El papel sigue aquí, en letra grande.',
  blurry: 'Hay partes que no se ven bien. Si algo suena raro, tomá la foto otra vez, más cerca.',
  careful: 'Lee letra de imprenta, no la letra a mano, y puede equivocarse. Antes de tomar una medicina, confirmá la dosis con quien te atiende o en la farmacia.',
  stays: 'La foto y lo que dice se quedan en tu teléfono, y se borran cuando salís de aquí.',
  foreign: (language: string) => `Este papel está en ${language}`,
  toSpanish: 'Pasarlo al español',
  asItIs: 'Leerlo como está',
  dictionary: 'La primera vez baja un diccionario de unos 30 MB. Después funciona sin internet.',
  translating: 'Pasándolo al español…',
  noDictionary: 'No se pudo bajar el diccionario. Revisá tu conexión y probá otra vez.',
  machine: 'Lo tradujo el teléfono y puede tener errores. Si es algo de ley, de papeles o de dinero, que lo revise alguien que sepa el idioma.',
  call: (number: string) => `Llamar al ${number}`,
  medicine: 'Parece una medicina',
  medicineLine: 'Te propongo las horas. Antes de guardar, comparalas con el papel.',
  visit: 'Parece una cita',
  remind: 'Que me lo recuerde',
  remindVisit: 'Que me la recuerde',
} as const;

/** The languages people here get papers in, and how many words it takes to be sure of each: Portuguese and Italian look like Spanish. */
export const LANGUAGES: Readonly<Record<string, { name: string; voice: string; sureAt: number }>> = {
  en: { name: 'inglés', voice: 'en-US', sureAt: 5 },
  fr: { name: 'francés', voice: 'fr-FR', sureAt: 9 },
  de: { name: 'alemán', voice: 'de-DE', sureAt: 9 },
  pt: { name: 'portugués', voice: 'pt-BR', sureAt: 24 },
  it: { name: 'italiano', voice: 'it-IT', sureAt: 24 },
};

export const ENGLISH_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'] as const;

/** A date only is an appointment when one of these stands near it. */
export const VISIT_WORDS = ['cita', 'consulta', 'control', 'examen', 'exámenes', 'cirugía', 'operación', 'vacuna', 'audiencia', 'entrevista', 'reunión', 'appointment', 'interview', 'hearing', 'visit'] as const;

/** Before a number of milligrams these are not the name of a medicine: "Tomar 500 mg". */
export const NOT_MEDICINES: readonly string[] = ['tomar', 'tome', 'tomá', 'aplicar', 'aplique', 'usar', 'use', 'inyectar', 'dosis', 'contiene', 'cada', 'peso', 'total', 'con', 'take', 'dose', 'contains', 'each', 'tableta', 'tabletas', 'cápsula', 'cápsulas'];

/** The part of the day a paper names, and the hour proposed for it. */
export const PARTS_OF_DAY: Lookup = { 'en ayunas': '06:30', mañana: '08:00', desayuno: '08:00', mediodía: '12:00', almuerzo: '12:30', tarde: '16:00', noche: '20:00', cena: '19:00', dormir: '21:00', acostarse: '21:00', morning: '08:00', noon: '12:00', evening: '19:00', night: '20:00', bedtime: '21:00' };
