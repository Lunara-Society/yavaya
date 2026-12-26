import { isPayCountry, type PayCountry } from '../guides/pay';
import { plain } from '../guides/listen';
import type { ReturnTopic } from '../guides/returning';
import { countryIn } from './read';
import { firstOf, words } from './text';

/**
 * "Me deportaron, ¿qué hago?", "deportaron a mi hermano", "no me pagaron en Estados Unidos": who came back, to where, and what
 * of it they ask (docs/roxi/RETURN.md). Why they came back is never asked, and nothing of it is kept.
 */
export type ReturnQuestion = { topic?: ReturnTopic; /** They wait for somebody, and are not the one who came back. */ waits?: true };

/** How every word of it begins: "deportado", "deportaron", "deportación", "repatriada", "retornados". */
const ROOTS = ['deporta', 'deported', 'deporting', 'autodeport', 'repatria', 'retornad'];
/** Those that would be "deporte" and "deportivo" if only their beginning were looked at. */
const WHOLE = ['deport', 'deporten', 'deporto'];
const SELF = ['me deport', 'nos deport', 'fui deport', 'fuimos deport', 'soy deport', 'vengo deport', 'vine deport', 'estoy deport', 'llegue deport', 'i was deport', 'i got deport', 'i am deport', 'deported me', 'deported us', 'we were deport'];
/** Their country, without its name. With one of the ways of coming back. */
const HOME = ['a mi pais', 'al pais', 'a nuestro pais', 'a mi tierra', 'a mi patria', 'a mi pueblo', 'in my country', 'to my country', 'to our country'];
const CAME = ['volvi', 'volvimos', 'regrese', 'regresamos', 'regresando', 'volver', 'regresar', 'regresarme', 'volverme', 'me vine', 'nos vinimos', 'vengo de', 'venimos de', 'back', 'came back', 'came home', 'returned', 'return', 'moved back'];
/** Somebody else made them go. Alone, "me sacaron" is losing a job: it counts when they say from which country. */
const SENT = ['me sacaron', 'nos sacaron', 'me echaron', 'nos echaron', 'me botaron', 'me regresaron', 'nos regresaron', 'lo regresaron', 'la regresaron', 'los regresaron', 'me devolvieron', 'nos devolvieron', 'kicked me out', 'kicked out'];
const SENT_BACK = ['mandan', 'mandaron', 'mandar', 'mando', 'manden'].flatMap((word) => [`${word} de regreso`, `${word} de vuelta`]).concat('sent back', 'sent me back', 'sent him back', 'sent her back');
/** They signed it themselves. */
const SIGNED = ['salida voluntaria', 'voluntary departure'];
const THERE = ['estados unidos', 'eeuu', 'ee uu', 'usa', 'united states', 'the us', 'the states', 'los estados', 'gringolandia', 'el gabacho', 'del gabacho', 'los yunais', 'el norte', 'del norte'];
/** After "en" or "de" only: Virginia is somebody's name, and La Florida a neighbourhood of Managua. */
const TOWNS = ['texas', 'houston', 'dallas', 'florida', 'miami', 'california', 'los angeles', 'nueva york', 'new york', 'chicago', 'new jersey', 'arizona', 'tennessee', 'luisiana', 'louisiana', 'maryland', 'boston', 'washington', 'las vegas', 'nevada', 'atlanta', 'carolina', 'virginia', 'georgia', 'north carolina'];
const at = (before: readonly string[], places: readonly string[]) => before.flatMap((word) => places.map((place) => `${word} ${place}`));
const WHERE = at(['en', 'de', 'desde', 'in', 'from'], TOWNS);
const OUT_OF = at(['de', 'of', 'from'], [...THERE, ...TOWNS]);
/** What each government calls it, and whose it is. */
const NAMES: ReadonlyArray<readonly [name: string, of: PayCountry, topic?: ReturnTopic]> = [['mexico te abraza', 'mx'], ['bienestar paisano', 'mx', 'money'], ['constancia de repatriacion', 'mx', 'papers'], ['retorno al hogar', 'gt'], ['programa bienvenido a casa', 'sv']];
/** Whose they are, when it is not themselves. */
const FAMILY = [
  'esposo', 'esposa', 'marido', 'mujer', 'hijo', 'hija', 'hijos', 'hermano', 'hermana', 'papa', 'mama', 'padre', 'madre', 'tio', 'tia', 'primo', 'prima', 'sobrino', 'sobrina', 'novio', 'novia', 'cunado', 'cunada', 'nieto', 'nieta', 'pareja', 'familiar', 'amigo', 'amiga', 'alguien', 'una persona',
  'husband', 'wife', 'son', 'daughter', 'brother', 'sister', 'father', 'mother', 'dad', 'mom', 'uncle', 'aunt', 'cousin', 'nephew', 'niece', 'boyfriend', 'girlfriend', 'relative', 'friend', 'someone', 'somebody',
];
const HELD = ['detenido', 'detenida', 'detenidos', 'detuvieron', 'detuvo', 'agarro', 'agarraron', 'arrestaron', 'arresto', 'llevo', 'encerrado', 'encerrada', 'preso', 'presa', 'cayo', 'detained', 'arrested', 'locked up', 'took'];
const LOOKED_FOR = ['busco', 'buscar', 'encontrar', 'encuentro', 'donde esta', 'donde lo tienen', 'find', 'where is'];
/** To be looked for there. ICE is also who sells the light in Costa Rica: it counts only with one of the words above. */
const HELD_AT = ['ice', 'la migra', 'centro de detencion', 'centro de detenciones', 'detention center', 'detention centre'];
const BY = ['inmigracion', 'migracion', 'immigration', ...HELD_AT];
const UNPAID = [
  'no me pagaron', 'no me pago', 'no me han pagado', 'no me quisieron pagar', 'no me quiso pagar', 'no me termino de pagar', 'sin pagarme', 'me quedaron debiendo', 'me quedo debiendo', 'me quedaron a deber', 'me deben', 'me debe', 'me robaron el sueldo', 'recuperar mi sueldo', 'cobrar mi sueldo',
  'did not pay me', 'didn t pay me', 'didnt pay me', 'never paid me', 'owes me', 'owe me', 'unpaid wages', 'was not paid', 'wasn t paid',
];
const THINGS = ['mis cosas', 'mis pertenencias', 'pertenencias', 'mi mochila', 'mi maleta', 'mi bolsa', 'mis maletas', 'mi celular', 'mi telefono', 'mi pasaporte', 'mis papeles', 'mis documentos', 'my things', 'my belongings', 'my bag', 'my phone', 'my backpack', 'my passport'];
const KEPT = ['quedaron', 'quedo', 'quitaron', 'quito', 'devuelvan', 'devuelven', 'devolvieron', 'recupero', 'recuperar', 'dejaron', 'deje', 'tienen', 'get back', 'took', 'kept', 'left', 'recover'];
/** They were born there. */
const BORN = ['son americanos', 'es americano', 'es americana', 'son gringos', 'nacieron alla', 'nacio alla', 'nacidos alla', 'nacido alla', 'nacida alla', 'nacidos en estados unidos', 'nacieron en estados unidos', 'nacio en estados unidos', 'american citizens', 'born in the united states', 'born in the us', 'born there'];
const AGAIN = ['volver a entrar', 'entrar otra vez', 'entrar de nuevo', 'volver a irme', 'irme otra vez', 'irme de nuevo', 'volver a estados unidos', 'regresar a estados unidos', 'regresarme a estados unidos', 'volver para alla', 'puedo volver', 'puedo regresar', 'cuando vuelvo', 'cuantos anos tengo que esperar', 'i 212', 'i212', 'go back to the united states', 'go back to the us', 'enter again', 'can i go back'];
/** What they ask after it, or in the same breath: the first that is there. */
const ABOUT: ReadonlyArray<readonly [ReturnTopic, readonly string[]]> = [
  ['papers', ['papeles', 'documento', 'documentos', 'cedula', 'dpi', 'dui', 'dni', 'curp', 'acta', 'partida', 'identidad', 'antecedentes', 'licencia', 'constancia', 'papers', 'documents', 'id card', 'licence', 'license']],
  ['work', ['trabajo', 'trabajar', 'empleo', 'chamba', 'negocio', 'a job', 'work', 'job']],
  ['school', ['escuela', 'colegio', 'estudiar', 'mis hijos', 'mis hijas', 'mis ninos', 'school', 'my kids', 'my children']],
  ['money', ['dinero', 'bono', 'plata', 'pisto', 'tarjeta', 'lempiras', 'pesos', 'ayuda economica', 'money', 'bonus', 'card']],
];
/** Somebody asks them for money with this, or they are still there and afraid of it: a fraud and a lawyer are other subjects. */
const NOT_IT = ['me piden', 'nos piden', 'piden dinero', 'piden que', 'pide dinero', 'depositar', 'deposite', 'amenaza', 'amenazan', 'me llamaron', 'nos llamaron', 'evitar', 'evito', 'que no me deporten', 'miedo de que', 'miedo que', 'da miedo', 'afraid of', 'afraid that', 'they ask me', 'asking for money', 'avoid'];
const SHORT = 9;

const FROM = ['de', 'desde', 'from'];
/** Before it, "de Honduras" is where they came from; anywhere else ("el aeropuerto de Guatemala", "soy de Honduras") it is where they are. */
const MOVING = ['volvi', 'volvimos', 'regrese', 'regresamos', 'regresaron', 'devolvieron', 'sacaron', 'echaron', 'botaron', 'vengo', 'venimos', 'vine', 'vinimos', 'llegue', 'llegamos', 'regresar', 'volver', 'regreso', 'vuelta', 'back', 'returned', 'came', 'moved', 'sent', 'kicked', 'out'];
/** "Me deportaron, soy de Guatemala." */
const ARE = ['soy', 'somos', 'es', 'son', 'am', 'm', 'are', 'is', 'i'];
const FAR = 3;
const isSent = (word: string): boolean => WHOLE.includes(word) || ROOTS.some((root) => word.startsWith(root));
/** The country they came back to, and whether they say from which: "me deportaron de México a Honduras" is Honduras. */
export function homeIn(text: string, asked = false): { home: PayCountry | null; left: boolean } {
  const raw = words(text);
  const said = raw.map((word) => plain(word));
  const rest: string[] = [];
  let from: string | null = null;
  for (let i = 0; i < raw.length; i += 1) {
    const moved = FROM.includes(said[i]!) && !ARE.includes(said[i - 1] ?? '') && said.slice(Math.max(0, i - FAR), i).some((word) => MOVING.includes(word) || isSent(word));
    const long = moved ? [1, 2, 3].find((n) => countryIn(raw.slice(i + 1, i + 1 + n).join(' '), true)) : undefined;
    if (long) { rest.push(','); from = countryIn(raw.slice(i + 1, i + 1 + long).join(' '), true); i += long; } else rest.push(raw[i]!);
  }
  // The names of the United States are looked at last, so that "15 años en Houston" does not hide "El Salvador".
  const found = countryIn(rest.join(' '), true) ?? (asked ? countryIn(text, true) : null);
  // "Vengo de Estelí y busco cuarto en Managua" is a move, and not a return.
  return { home: isPayCountry(found) ? found : null, left: from !== null && from !== found };
}

/** `before`: what she was already telling them about. Then a few words are about that too; and `buttons` are the ones she offered. */
export function returnIn(text: string, before: ReturnQuestion | null, buttons: Partial<Record<ReturnTopic, string>>): (ReturnQuestion & { of?: PayCountry }) | null {
  const mine: ReturnQuestion = before?.waits ? { waits: true } : {};
  const pressed = before ? (Object.keys(buttons) as ReturnTopic[]).find((topic) => plain(buttons[topic]!) === plain(text.trim())) : undefined;
  if (pressed) return { ...mine, topic: pressed };
  const said = words(text).map((word) => plain(word));
  const has = (all: readonly string[]) => firstOf(said, all) !== null;
  if (has(NOT_IT)) return null;
  const named = NAMES.find(([name]) => has([name]));
  const there = has(THERE) || has(WHERE);
  const family = has(FAMILY);
  const line = said.join(' ');
  const self = SELF.some((phrase) => line.includes(phrase));
  const { home, left } = homeIn(text);
  // "Me agarró ICE y me mandaron para México."
  const caught = !family && has(HELD) && has(BY) && said.includes('me');
  const sent = said.some(isSent) || named !== undefined || caught || has(SIGNED) || (has(SENT) && (left || has(OUT_OF) || has(['la frontera', 'the border']))) || (has(SENT_BACK) && (there || home !== null) && (family || said.includes('me')));
  const known = sent || before !== null;
  // Each of these is a subject of its own, and says by itself that it happened there.
  if (family && ((has(HELD_AT) && (has(HELD) || has(LOOKED_FOR) || has(['centro de detencion', 'detention center', 'detention centre']))) || (has(HELD) && has(BY)) || (there && !known && !has(CAME) && has(['detenido', 'detenida', 'detained'])))) return { waits: true, topic: 'find' };
  if (has(UNPAID) && (there || known)) return { ...mine, topic: 'wages' };
  if (has(THINGS) && has(KEPT) && (has(BY) || known)) return { ...mine, topic: 'things' };
  if (has(AGAIN) && known) return { ...mine, topic: 'back' };
  const about = named?.[2] ?? ABOUT.find(([, ways]) => has(ways))?.[0] ?? (has(BORN) ? 'school' : undefined);
  const came = has(CAME) && (has(HOME) || there || (left && home !== null) || (has(BORN) && home !== null));
  if (sent || came) return { ...(family && !self && !came ? { waits: true } : {}), ...(about ? { topic: about } : {}), ...(named ? { of: named[1] } : {}) };
  return before && about && said.length <= SHORT ? { ...mine, topic: about } : null;
}
