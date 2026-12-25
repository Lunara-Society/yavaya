import { AID_FOR, type AidFor } from '../guides/aid';
import { plain } from '../guides/listen';
import { DIGITS, findWords, firstOf, words } from './text';

/**
 * "¿Qué ayuda del Gobierno le toca a mi mamá? Tiene 72 años": whom it is for and how old they are (docs/roxi/AID.md).
 * Nothing else is asked: how poor somebody is is for the office to look at, and not for us to know.
 */
export type AidQuestion = { who?: AidFor; age?: number };
/** `of`: the country that the programme's name says, when they said no other. */
export type AidAsked = AidQuestion & { of?: string };

/** Said by themselves, they ask for it. */
const NAMES = [
  '120 a los 65', 'ciento veinte a los sesenta', 'red de oportunidades', 'angel guardian', 'senapan', 'avancemos', 'imas', 'bolsa social', 'bono social', 'adulto mayor', 'aporte economico', 'mides', 'sedesol', 'inabve', 'invur', 'regimen no contributivo', 'pension reducida',
  'rita cetina', 'jovenes construyendo', 'pension bienestar', 'pension del bienestar', 'programas del bienestar', 'programas sociales', 'programa social', 'ayudas sociales', 'ayuda social', 'bono de vivienda', 'subsidio de vivienda', 'bono familiar', 'subsidio al gas', 'subsidio del gas',
  'welfare', 'social programs', 'social programmes', 'government benefits',
];
/** Whose each name is. MIDES is of Guatemala and of Panama, and says nothing. */
const OF: ReadonlyArray<readonly [country: string, names: readonly string[], who?: AidFor]> = [
  ['pa', ['120 a los 65', 'ciento veinte a los sesenta'], 'old'], ['pa', ['angel guardian'], 'disability'], ['pa', ['red de oportunidades', 'senapan']], ['cr', ['avancemos'], 'school'], ['cr', ['imas', 'regimen no contributivo']], ['gt', ['bolsa social'], 'food'], ['gt', ['bono social']],
  ['sv', ['inabve'], 'old'], ['hn', ['sedesol']], ['ni', ['invur'], 'home'], ['ni', ['pension reducida'], 'old'], ['cr', ['bono familiar'], 'home'], ['mx', ['rita cetina'], 'school'], ['mx', ['jovenes construyendo'], 'study'], ['mx', ['pension bienestar', 'pension del bienestar', 'programas del bienestar']],
];
const HELP = ['ayuda', 'ayudas', 'apoyo', 'apoyos', 'bono', 'bonos', 'subsidio', 'subsidios', 'beca', 'becas', 'beneficio', 'beneficios', 'help', 'benefit', 'benefits', 'support', 'scholarship', 'scholarships', 'grant', 'grants'];
/** "Ayuda con mi estado de cuenta" and "ayuda para una carta a la alcaldía" are other things: these say whose help it is. */
const STATE = ['gobierno', 'del estado', 'el estado', 'de la alcaldia', 'la alcaldia da', 'de la municipalidad', 'del municipio', 'del ministerio', 'government', 'the state'];
const WRITING = ['carta', 'escribir', 'escribe', 'escribeme', 'redactar', 'queja', 'reclamo', 'letter', 'write', 'complaint'];
/** With one of the words of help: "¿qué bonos hay?", "¿qué ayuda me toca?", "¿cómo pido una beca?". */
const ASKED = ['me toca', 'le toca', 'nos toca', 'les toca', 'me tocan', 'nos tocan', 'tengo derecho', 'tiene derecho', 'tenemos derecho', 'can i get', 'can we get', 'can she get', 'can he get', 'am i entitled'];
const WANTED = ['bono', 'bonos', 'subsidio', 'subsidios', 'beca', 'becas', 'scholarship', 'scholarships', 'grant', 'grants'];
const HOW = ['que', 'cual', 'cuales', 'como', 'hay', 'quiero', 'quisiera', 'necesito', 'busco', 'pedir', 'solicitar', 'inscribir', 'inscribirme', 'what', 'how', 'which', 'any', 'want', 'need', 'apply'];
/** "Bono 14" is a wage, "bono de productividad" too, and "bono" in a shop is a coupon. */
const NOT_IT = ['bono 14', 'bono catorce', 'bono de productividad', 'bono navideno', 'bono de navidad', 'pension alimenticia', 'pension de alimentos', 'aguinaldo', 'treceavo', 'liquidacion'];

/** The first that is there wins, so what says most goes first: "un niño con discapacidad" is not "a child at school". */
const WHO: ReadonlyArray<readonly [AidFor, readonly string[]]> = [
  ['disability', ['discapacidad', 'discapacitado', 'discapacitada', 'silla de ruedas', 'no puede caminar', 'no puede trabajar', 'ciego', 'ciega', 'sordo', 'sorda', 'angel guardian', 'disability', 'disabled', 'wheelchair', 'blind', 'deaf']],
  ['home', ['vivienda', 'casa propia', 'comprar casa', 'comprar una casa', 'construir', 'arreglar mi casa', 'arreglar la casa', 'necesitamos casa', 'necesito casa', 'tener casa', 'para casa', 'para una casa', 'terreno', 'techo', 'prima', 'need a home', 'housing', 'buy a house', 'buy a home']],
  ['baby', ['bebe', 'bebes', 'embarazada', 'embarazadas', 'embarazo', 'recien nacido', 'recien nacida', 'voy a tener un hijo', 'baby', 'pregnant', 'newborn']],
  ['study', ['universidad', 'universitario', 'universitaria', 'bachillerato', 'prepa', 'preparatoria', 'joven', 'jovenes', 'para estudiar', 'seguir estudiando', 'jovenes construyendo', 'university', 'college', 'young person', 'young people']],
  ['school', ['escuela', 'escuelas', 'escolar', 'escolares', 'colegio', 'primaria', 'secundaria', 'kinder', 'uniforme', 'uniformes', 'utiles', 'mochila', 'mis hijos', 'mis hijas', 'mi hijo', 'mi hija', 'niño', 'niña', 'niños', 'niñas', 'avancemos', 'rita cetina', 'school', 'my kids', 'my children', 'child', 'children']],
  ['old', ['mayor', 'mayores', 'anciano', 'anciana', 'ancianos', 'viejito', 'viejita', 'viejitos', 'tercera edad', 'abuelo', 'abuela', 'abuelos', 'abuelita', 'abuelito', 'jubilacion', 'jubilarme', 'pension', 'older', 'elderly', 'grandmother', 'grandfather', 'grandma', 'grandpa', 'retired']],
  ['food', ['comida', 'comer', 'alimentos', 'hambre', 'no me alcanza', 'no nos alcanza', 'no alcanza', 'pobre', 'pobres', 'pobreza', 'sin dinero', 'no tengo dinero', 'no tenemos dinero', 'sin trabajo', 'no tengo trabajo', 'gas', 'madre soltera', 'madres solteras', 'food', 'make ends meet', 'no money', 'single mother']],
];
/** From this age on, whoever is spoken of is an older person even if nobody says it. */
const OLD_FROM = 60;
const [BABY_UNTIL, CHILD_UNTIL, YOUNG_UNTIL] = [5, 15, 29];
const YEARS = ['anos', 'ano', 'years', 'year'];
const OLDEST = 115;

const flat = (text: string): string[] => words(text).map((word) => plain(word));
/** "Tiene 72 años", "72 years old". Not "hace 5 años": that is how long ago. */
function ageIn(said: readonly string[]): number | undefined {
  const at = said.findIndex((word, i) => YEARS.includes(word) && DIGITS.test(said[i - 1] ?? '') && !['hace', 'desde', 'por', 'for'].includes(said[i - 2] ?? '') && said[i + 1] !== 'ago');
  const age = at > 0 ? Number(said[at - 1]) : undefined;
  return age !== undefined && age <= OLDEST ? age : undefined;
}
function whoIn(said: readonly string[], age: number | undefined): AidFor | undefined {
  const named = WHO.find(([, ways]) => firstOf(said, ways.map((way) => plain(way))))?.[0];
  // The age says more than the word: "mi hijo de 3 años" does not go to school, and "mi mamá, de 72" is an older person.
  if (age === undefined || (named !== undefined && !['school', 'food'].includes(named))) return named;
  if (age >= OLD_FROM) return 'old';
  if (age <= BABY_UNTIL) return 'baby';
  if (age <= CHILD_UNTIL) return 'school';
  return age <= YOUNG_UNTIL && named !== 'food' ? 'study' : named;
}

const asksForIt = (said: readonly string[]): boolean => {
  if (firstOf(said, NOT_IT)) return false;
  if (firstOf(said, WRITING)) return false;
  if (firstOf(said, NAMES)) return true;
  const help = said.findIndex((word) => HELP.includes(word));
  if (help < 0) return false;
  return firstOf(said, STATE) !== null || firstOf(said, ASKED) !== null || (WANTED.includes(said[help]!) && said.some((word) => HOW.includes(word)));
};

/** Few enough words to be an answer to what she asked, or "¿y para mi hijo?" after what she told. */
const SHORT = 9;
/**
 * `before`: what she was already telling them about. Then a short message that says who or how old is about that too, and
 * `buttons` are the words of the ones she offered.
 */
export function aidIn(text: string, before: AidQuestion | null, buttons: Readonly<Record<AidFor, string>>): AidAsked | null {
  const said = flat(text);
  const pressed = before ? AID_FOR.find((who) => plain(buttons[who]) === plain(text.trim())) : undefined;
  if (pressed) return { who: pressed, ...(before?.age !== undefined && before.who === undefined ? { age: before.age } : {}) };
  const age = ageIn(said);
  const who = whoIn(said, age);
  if (asksForIt(said)) {
    const [of, , usually] = OF.find(([, names]) => firstOf(said, names)) ?? [];
    const whom = who ?? usually;
    return { ...(whom ? { who: whom } : {}), ...(age !== undefined ? { age } : {}), ...(of ? { of } : {}) };
  }
  if (!before || said.length > SHORT || findWords(said, 'gracias') >= 0) return null;
  if (who) return { who, ...(age !== undefined ? { age } : {}) };
  // "Tiene 68": she had asked for whom, or had told them that it depends on the age.
  const alone = age ?? (said.length <= 2 && DIGITS.test(said.at(-1) ?? '') && Number(said.at(-1)) <= OLDEST ? Number(said.at(-1)) : undefined);
  return alone === undefined ? null : { who: before.who ?? whoIn([], alone), age: alone };
}
