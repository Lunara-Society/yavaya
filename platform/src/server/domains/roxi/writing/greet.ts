import type { Occasion } from '@/config/greeting';
import { plain } from '../guides/listen';
import { capital, firstOf, words } from './text';
import { table } from './table';

/**
 * "Hazme un video de cumpleaños para mi mamá", "quiero felicitar a Carlos porque se graduó" (docs/roxi/GREETING.md): what is
 * celebrated, and the name if they say it. She opens the page with it written; they make it and they send it.
 */
export type GreetOrder = { occasion: Occasion; name: string };

/** Said by themselves, they ask for it. */
const ASKED = ['felicitar', 'felicita a', 'como felicito a', 'papel picado con', 'video con el nombre', 'video con su nombre', 'felicitacion', 'felicitaciones para', 'tarjeta de cumpleanos', 'tarjeta de ano nuevo', 'tarjeta para el cumpleanos', 'birthday card', 'greeting card', 'new year card', 'congratulate'];
const FILM = ['video', 'videito', 'tarjeta', 'saludo', 'card', 'greeting'];
const OF: ReadonlyArray<readonly [Occasion, readonly string[]]> = [
  ['birthday', ['cumpleanos', 'cumple', 'cumple anos', 'birthday']],
  ['newyear', ['ano nuevo', 'fin de ano', 'nuevo ano', 'feliz ano', 'new year', 'new years']],
];
/** Other reasons to be glad for somebody: with one of the words of a video, it is about that too. */
const GLAD = ['felicidades', 'graduo', 'graduacion', 'se gradua', 'boda', 'se casa', 'se casaron', 'nacio su', 'ascenso', 'graduation', 'wedding', 'congratulations'];
/** To be written, and not made: her brain does it. And "te felicito" is for her. */
const NOT_IT = ['carta', 'mensaje', 'poema', 'verso', 'versos', 'escribeme', 'escribe', 'texto', 'palabras', 'discurso', 'te felicito', 'felicitarte', 'letter', 'message', 'poem', 'write', 'recuerda', 'recuerdame', 'vendo', 'comprar', 'cuanto cuesta', 'precio', 'pastel', 'queque', 'pinata', 'invitar', 'invitacion', 'invitaciones', 'invitation', 'invite'];

/** Said of whom it is for. Those that are also what one calls them are cut in paper as they are: "MAMÁ". */
const CALLED: Readonly<Record<string, string>> = table({ mama: 'Mamá', papa: 'Papá', abuela: 'Abuela', abuelo: 'Abuelo', abuelita: 'Abuelita', abuelito: 'Abuelito', mamita: 'Mamita', papito: 'Papito', tia: 'Tía', tio: 'Tío', hermana: 'Hermana', hermano: 'Hermano', hija: 'Hija', hijo: 'Hijo', madrina: 'Madrina', padrino: 'Padrino', mom: 'Mom', dad: 'Dad', grandma: 'Grandma', grandpa: 'Grandpa' });
const THEIRS = new Set([...Object.keys(CALLED), 'mi', 'mis', 'nuestra', 'nuestro', 'my', 'la', 'el', 'una', 'un', 'the', 'a', 'esposa', 'esposo', 'marido', 'mujer', 'novia', 'novio', 'amiga', 'amigo', 'prima', 'primo', 'sobrina', 'sobrino', 'jefe', 'jefa', 'vecina', 'vecino', 'cunada', 'cunado', 'suegra', 'suegro', 'comadre', 'compadre', 'nieta', 'nieto', 'senora', 'don', 'dona', 'wife', 'husband', 'friend', 'sister', 'brother', 'daughter', 'son', 'se', 'llama', 'es', 'called']);
const BEFORE = ['para', 'a', 'de', 'for', 'to'];
/** Where a name ends. */
const AFTER = new Set(['felicitar', 'felicitarla', 'felicitarlo', 'birthday', 'card', 'greeting', 'new', 'happy', 'felicitacion', 'tarjeta', 'saludo', 'que', 'porque', 'por', 'con', 'en', 'hoy', 'manana', 'el', 'la', 'este', 'esta', 'cumple', 'cumpleanos', 'ya', 'y', 'se', 'su', 'mi', 'ano', 'video', 'who', 'because', 'and', 'today', 'tomorrow', 'on', 'whatsapp', 'favor', 'ti', 'mandar', 'enviar', 'mandarle', 'hacer', 'un', 'una', 'nuevo', 'fin', 'todos', 'todas', 'familia', 'los', 'las', 'mis', 'cumplir']);
const LONGEST_NAME = 3;

export function personIn(text: string): string {
  const raw = words(text);
  const said = raw.map((word) => plain(word));
  let called = '';
  for (let i = 0; i < said.length; i += 1) {
    if (!BEFORE.includes(said[i]!)) continue;
    let from = i + 1;
    while (from < said.length && THEIRS.has(said[from]!)) { called ||= CALLED[said[from]!] ?? ''; from += 1; }
    if (said[from] === 'familia' && said[from + 1] && !AFTER.has(said[from + 1]!)) return `Familia ${capital(raw[from + 1]!)}`;
    let end = from;
    while (end < said.length && end - from < LONGEST_NAME && !AFTER.has(said[end]!) && !BEFORE.includes(said[end]!) && !THEIRS.has(said[end]!)) end += 1;
    // "Para mañana" and "de cumpleaños" are no names.
    if (end > from) return raw.slice(from, end).map(capital).join(' ');
  }
  return called;
}

export function greetIn(text: string): GreetOrder | null {
  const said = words(text).map((word) => plain(word));
  const has = (all: readonly string[]) => firstOf(said, all) !== null;
  if (has(NOT_IT)) return null;
  const occasion = OF.find(([, ways]) => has(ways))?.[0];
  if (!has(ASKED) && !(has(FILM) && (occasion || has(GLAD)))) return null;
  return { occasion: occasion ?? 'congrats', name: personIn(text) };
}

const BIRTHDAY = OF[0]![1];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'setiembre', 'octubre', 'noviembre', 'diciembre', 'january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** With one of these it is a question, or a party to prepare. */
const WANTS = ['que le', 'que me', 'cuanto', 'cuanta', 'cuantos', 'cuando', 'como', 'quiero', 'queremos', 'necesito', 'fiesta', 'regalo', 'celebrar', 'invitar', 'invitacion', 'presupuesto', 'organizar', 'pastel', 'queque', 'pinata', 'what', 'how', 'when', 'party', 'gift'];
const KEEP = ['anota que', 'anotate que', 'anotame que', 'apunta que', 'apuntame que', 'guarda que', 'anota', 'anotate', 'anotame', 'apunta', 'apuntame', 'guarda', 'guardame', 'write down', 'save'];

/** "Anota el cumpleaños de Ana el 3 de mayo", "mi mamá cumple años el 5 de mayo": a day to be reminded of every year. What is left of it without the order, or null. */
export function birthdayTold(text: string): string | null {
  const raw = words(text);
  const said = raw.map((word) => plain(word));
  const has = (all: readonly string[]) => firstOf(said, all) !== null;
  if (text.includes('?') || !has(BIRTHDAY) || !has(MONTHS) || has(WANTS)) return null;
  const order = firstOf(said, KEEP);
  // "El cumpleaños de mi hija ES el 8": what is left is the title of the reminder.
  return raw.filter((_, i) => i >= (order && order.at === 0 ? order.end : 0) && !(['es', 'is', 'cae'].includes(said[i]!) && ['el', 'on'].includes(said[i + 1] ?? ''))).join(' ');
}
/** Of a reminder that is a birthday, whose it is; null when it is about something else. */
export function birthdayOf(title: string): string | null {
  const said = words(title).map((word) => plain(word));
  if (!firstOf(said, BIRTHDAY)) return null;
  return personIn(title) || said.map((word) => CALLED[word]).find(Boolean) || '';
}
