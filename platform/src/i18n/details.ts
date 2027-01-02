import type { Locale } from './config';

/**
 * What the one box of the home page says it understood of a sentence, and what nobody has said yet
 * (server/domains/discovery/details.ts). In "tú", like the rest of the website.
 */
export type DetailWords = {
  lives: (place: string) => string; from: (place: string) => string; to: (place: string) => string;
  daily: string; delivery: string;
  most: (money: string) => string; least: (money: string) => string; between: (least: string, most: string) => string;
  today: string; tomorrow: string; on: (day: string) => string; by: (day: string) => string;
  /** How far, and what is missing to decide. */
  way: (from: string, to: string) => string; km: (many: string) => string; lastBus: string; timetable: string; fare: string;
  /** What to do about what is missing. */
  work: string; trip: string; deliveryPrice: string; asksDelivery: string;
  noTimetables: string;
  /** Under a question of hers: the answer goes on in the same sentence. */
  add: string;
  birthday: { today: string; tomorrow: string; on: (day: string) => string };
};

const es: DetailWords = {
  lives: (place) => `Vives en ${place}`, from: (place) => `De ${place}`, to: (place) => `A ${place}`,
  daily: 'Volver cada día a casa', delivery: 'Con envío',
  most: (money) => `Hasta ${money}`, least: (money) => `Desde ${money}`, between: (least, most) => `Entre ${least} y ${most}`,
  today: 'Hoy', tomorrow: 'Mañana', on: (day) => `El ${day}`, by: (day) => `Antes del ${day}`,
  way: (from, to) => `De ${from} a ${to}`, km: (many) => `${many} km en línea recta`, lastBus: 'Último bus para volver', timetable: 'Horario del bus', fare: 'Pasaje',
  work: 'Por carretera es más lejos. Antes de aceptar, pregunta a qué hora sales y a qué hora pasa tu último bus.',
  trip: 'Por carretera es más lejos.',
  deliveryPrice: 'Precio del envío', asksDelivery: 'Pregúntalo antes de cerrar el trato.',
  noTimetables: 'Todavía no tenemos los horarios ni el pasaje entre ciudades. Pregúntalos en la terminal antes de salir.',
  add: 'Escríbelo aquí mismo, al final de tu frase.',
  birthday: { today: 'Es hoy. Todavía alcanzas a mandarle un video con su nombre.', tomorrow: 'Es mañana. Puedes dejarle listo un video con su nombre.', on: (day) => `Es el ${day}. Puedes dejarle listo un video con su nombre.` },
};
const en: DetailWords = {
  lives: (place) => `You live in ${place}`, from: (place) => `From ${place}`, to: (place) => `To ${place}`,
  daily: 'Back home every day', delivery: 'With delivery',
  most: (money) => `Up to ${money}`, least: (money) => `From ${money}`, between: (least, most) => `Between ${least} and ${most}`,
  today: 'Today', tomorrow: 'Tomorrow', on: (day) => `On ${day}`, by: (day) => `Before ${day}`,
  way: (from, to) => `From ${from} to ${to}`, km: (many) => `${many} km in a straight line`, lastBus: 'Last bus back', timetable: 'Bus timetable', fare: 'Fare',
  work: 'By road it is further. Before you say yes, ask what time you finish and what time your last bus leaves.',
  trip: 'By road it is further.',
  deliveryPrice: 'Delivery price', asksDelivery: 'Ask before you close the deal.',
  noTimetables: 'We do not have the timetables or fares between towns yet. Ask at the bus terminal before you leave.',
  add: 'Write it right here, at the end of your sentence.',
  birthday: { today: 'It is today. You still have time to send a video with their name.', tomorrow: 'It is tomorrow. You can have a video with their name ready.', on: (day) => `It is on ${day}. You can have a video with their name ready.` },
};
export const detailWords = (locale: Locale): DetailWords => (locale === 'es' ? es : en);
