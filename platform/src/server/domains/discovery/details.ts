import type { Town, Towns } from '@/server/domains/geography/by-name';
import { plain } from '@/server/domains/roxi/guides/listen';
import { dayIn, iso, read } from '@/server/domains/roxi/writing/read';
import { inMessage, isKnown, mainOf, wantedIn } from '@/server/search/understand';

/**
 * What somebody says around the thing that they want (docs/LOOK.md, "The box"): "busco trabajo en Granada y vivo en Nandaime,
 * necesito regresar a casa todos los días" is work, and three conditions. Whoever understood only the subject ("trabajo") sent
 * them to a page, where they had to say all of it again.
 *
 * It takes the conditions out of the sentence, one by one, and leaves the thing in their own words (`bare`), for what was here
 * already: the search, the doors and Roxi's own understanding, which do well with a few words and badly with many.
 *
 * Nothing is guessed: what is not in the sentence is not in the answer. It reads, and does not look anything up; the names of
 * the towns are given to it.
 */
export type Details = {
  /** Where it is wanted. */
  at?: Town;
  /** Where they live, when they say it apart. */
  home?: Town;
  /** A way to go. */
  from?: Town; to?: Town;
  /** They go back home every day. */
  daily?: true;
  /** "De lunes a viernes" and "de noche", in their words. */
  days?: string; hours?: string;
  when?: { date: string; /** Not after that day. */ by?: true };
  /** What they can pay. `coin`: the one that they named. */
  most?: number; least?: number; coin?: string;
  delivery?: true;
  /** "Para mi hijo": for whom it is, in their words. */
  whom?: string;
  /** What is left: the thing. */
  bare: string;
};

type Piece = { raw: string; said: string; from: number; to: number };
/** One for each piece of writing/read.ts, with its place in the text. Matches "mañana", "5:30" and "$"; rejects "¿". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5Cd%5B%5Cd.%2C%3A%2F%5D%2A%5B%C2%BC%C2%BD%C2%BE%5D%3F%7C%5B%C2%BC%C2%BD%C2%BE%5D%7C%5Cp%7BL%7D%2B%7C%5B%24%25%5D */
const WORD = /\d[\d.,:/]*[¼½¾]?|[¼½¾]|\p{L}+|[$%]/gu;
const piecesOf = (text: string): Piece[] => [...text.matchAll(WORD)].map((match) => ({ raw: match[0], said: plain(match[0]), from: match.index, to: match.index + match[0].length }));

// Places ------------------------------------------------------------------------
const LONGEST_NAME = 5;
const LIVES = new Set(['vivo', 'vivimos', 'vive', 'resido', 'live', 'living']);
const AND = new Set(['y', 'pero', 'aunque', 'and', 'but', 'pues', 'porque']);
const SELF = new Set(['yo', 'i', 'que', 'nosotros', 'we']);
const INSIDE = new Set(['en', 'in', 'at']);
const AROUND = new Set(['por', 'near', 'around']);
const TOWARDS = new Set(['a', 'al', 'hasta', 'hacia', 'para', 'to', 'into']);
const LEAVING = new Set(['salgo', 'salir', 'sale', 'saliendo', 'salimos', 'vengo', 'viajo', 'viajar', 'voy', 'ir', 'vamos', 'leaving', 'leave', 'going', 'go', 'get', 'travel']);
const KIND_OF_TOWN = new Set(['ciudad', 'municipio', 'pueblo', 'departamento', 'city', 'town']);
/** Towns somewhere else are called like a country too, and that is never the one they mean. */
const COUNTRIES = new Set(['nicaragua', 'guatemala', 'el salvador', 'honduras', 'costa rica', 'panama', 'belice', 'belize', 'mexico', 'espana', 'spain', 'colombia']);
/** Towns too, and much more often a word. They are a place only when they are written as one, after a word that leads to it. */
const ALSO_WORDS = new Set(['frontera', 'progreso', 'victoria', 'libertad', 'union', 'esperanza', 'trinidad', 'concepcion', 'dolores', 'mercedes', 'palma', 'palmar', 'sabana', 'centro', 'reforma', 'independencia', 'soledad', 'cruz', 'carmen', 'rosario', 'paraiso', 'porvenir', 'triunfo', 'jardin', 'mercado', 'puente', 'aurora', 'corazon', 'real', 'buena vista', 'la union', 'la esperanza', 'la libertad', 'el centro', 'la paz', 'el progreso', 'el triunfo', 'el rosario', 'el porvenir', 'el paraiso', 'la cruz', 'la palma', 'el carmen', 'la trinidad', 'la victoria', 'las flores', 'la reforma']);
/** "Vendo mi casa en León" says where the house is, and not where they live. */
const HANDS_OVER = new Set(['vendo', 'vender', 'alquilo', 'rento', 'sell', 'selling']);
/** A town that is not in their country has to be a big one: small ones are called like anything. */
const BIG = 20_000;

/** Their own country first; then the one where more people live. Its department, when it has one of the same name: it is there what is published around the town too. */
function townOf(named: readonly Town[], country: string | undefined): Town | null {
  const mine = named.filter((town) => town.country === country);
  const from = mine.length ? mine : named.filter((town) => town.level !== 'town' || town.people >= BIG);
  const rank = { city: 2, town: 1, state: 0 };
  const best = [...from].sort((a, b) => rank[b.level] - rank[a.level] || b.people - a.people)[0];
  if (!best) return null;
  const whole = from.find((town) => town.level === 'state' && best.code.startsWith(`${town.code}.`));
  return whole ? { ...best, code: whole.code } : best;
}

type Role = 'at' | 'home' | 'from' | 'to';
type Named = { role: Role; town: Town; start: number; end: number };
function placesIn(pieces: readonly Piece[], towns: Towns, country: string | undefined): Named[] {
  const said = pieces.map((piece) => piece.said);
  const nameAt = (at: number): { end: number; town: Town; key: string } | null => {
    for (let end = Math.min(pieces.length, at + LONGEST_NAME); end > at; end -= 1) {
      const key = said.slice(at, end).join(' ');
      const named = towns.get(key);
      const town = named ? townOf(named, country) : null;
      if (town && !(COUNTRIES.has(key) && town.country !== country)) return { end, town, key };
    }
    return null;
  };
  const found: Named[] = [];
  for (let at = 0; at < pieces.length; at += 1) {
    const name = nameAt(at);
    if (!name) continue;
    const { end, town, key } = name;
    const capital = pieces[at]!.raw[0] !== said[at]![0] && pieces[at]!.raw[0] === pieces[at]!.raw[0]!.toLocaleUpperCase('es');
    // "En la ciudad de Granada": the word that leads there is before all of that.
    let lead = at - 1;
    if (said[lead] === 'de' && KIND_OF_TOWN.has(said[lead - 1] ?? '')) { lead -= 2; if (said[lead] === 'la' || said[lead] === 'el') lead -= 1; }
    const [word, before, earlier] = [said[lead] ?? '', said[lead - 1] ?? '', said[lead - 2] ?? ''];
    const leads = INSIDE.has(word) || AROUND.has(word) || TOWARDS.has(word) || ['de', 'del', 'desde', 'from', 'entre', 'between'].includes(word) || (AND.has(word) && found.at(-1)?.role === 'from' && found.at(-1)!.end === lead);
    // "Mora", "Limón" and "Flores" are towns, and much more often something else.
    if ((ALSO_WORDS.has(key) || (!key.includes(' ') && isKnown(key))) && !(capital && leads)) continue;
    // Without a word that leads to it, it is a place when they wrote it as one, or when it is the last thing they say and a city of theirs: "plomero masaya".
    if (word === 'real' || (!leads && !(at > 0 && (capital || (end === pieces.length && town.level === 'city' && town.country === country))))) continue;
    if (['a', 'al', 'de', 'del', 'para', 'por'].includes(word) && !capital && town.level === 'town' && town.people < BIG) continue;
    const whole = (start: number): number => { let from = start; if (SELF.has(said[from - 1] ?? '')) from -= 1; if (AND.has(said[from - 1] ?? '')) from -= 1; return from; };
    const goesOn = TOWARDS.has(said[end] ?? '') && nameAt(end + 1) !== null;
    const put = (role: Role, start: number) => { found.push({ role, town, start, end }); };
    if (INSIDE.has(word) && LIVES.has(before)) put('home', whole(lead - 1));
    else if (INSIDE.has(word) && before === 'casa' && earlier === 'mi' && !HANDS_OVER.has(said[lead - 3] ?? '')) put('home', whole(lead - 2));
    else if (['de', 'from'].includes(word) && ['soy', 'somos', 'am', 'm'].includes(before) && !goesOn) put('home', whole(lead - 1));
    else if (['de', 'del'].includes(word) && ['cerca', 'alrededores', 'lado'].includes(before)) put('at', lead - 1);
    else if (['entre', 'between'].includes(word)) put('from', lead);
    else if (['desde', 'from'].includes(word) || (word === 'de' && (goesOn || LEAVING.has(before)))) put('from', lead);
    else if (AND.has(word) && leads) put('to', lead);
    else if (TOWARDS.has(word)) put('to', lead);
    else put('at', leads ? lead : at);
    at = end - 1;
  }
  return found;
}

// Phrases -----------------------------------------------------------------------
/** "Necesito regresar a casa todos los días". Read on words with one space between them, without accents. Matches "volver cada dia"; rejects "volver a verte". Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3C%3D%5E%7C%20%29%28%3F%3A%28%3F%3Ay%7Cpero%7Cand%7Cbut%7Cque%29%20%29%3F%28%3F%3A%28%3F%3Anecesito%7Cquiero%7Ctengo%20que%7Cdebo%7Cpuedo%7Cpoder%7Ci%20need%20to%7Ci%20have%20to%7Cneed%20to%7Chave%20to%7Cmust%29%20%29%3F%28%3F%3Aregresar%7Cvolver%7Cregreso%7Cvuelvo%7Cir%20y%20venir%7Cviajar%7Cgo%20back%7Cget%20back%7Ccome%20back%7Cget%20home%7Cgo%20home%7Creturn%29%28%3F%3A%20%28%3F%3Aa%7Cal%7Cto%7Cmy%7Cla%7Cmi%7Cel%7Ccasa%7Chome%7Cback%29%29%7B0%2C3%7D%20%28%3F%3Atodos%20los%20dias%7Ccada%20dia%7Ca%20diario%7Cdiario%7Cdiariamente%7Ccada%20noche%7Cevery%20day%7Ceach%20day%7Cdaily%7Cevery%20night%29%28%3F%3D%20%7C%24%29 */
const BACK_DAILY = /(?<=^| )(?:(?:y|pero|and|but|que) )?(?:(?:necesito|quiero|tengo que|debo|puedo|poder|i need to|i have to|need to|have to|must) )?(?:regresar|volver|regreso|vuelvo|ir y venir|viajar|go back|get back|come back|get home|go home|return)(?: (?:a|al|to|my|la|mi|el|casa|home|back)){0,3} (?:todos los dias|cada dia|a diario|diario|diariamente|cada noche|every day|each day|daily|every night)(?= |$)/;
/** Matches "de lunes a viernes" and "monday to friday"; rejects "el lunes". Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3C%3D%5E%7C%20%29%28%3F%3A%28%3F%3Ade%7Cfrom%29%20%29%3F%28%3F%3Alunes%7Cmartes%7Cmiercoles%7Cjueves%7Cviernes%7Csabado%7Cdomingo%7Cmonday%7Ctuesday%7Cwednesday%7Cthursday%7Cfriday%7Csaturday%7Csunday%29%20%28%3F%3Aa%7Cto%29%20%28%3F%3Alunes%7Cmartes%7Cmiercoles%7Cjueves%7Cviernes%7Csabado%7Cdomingo%7Cmonday%7Ctuesday%7Cwednesday%7Cthursday%7Cfriday%7Csaturday%7Csunday%29%28%3F%3D%20%7C%24%29 */
const WEEK = /(?<=^| )(?:(?:de|from) )?(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|monday|tuesday|wednesday|thursday|friday|saturday|sunday) (?:a|to) (?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?= |$)/;
/** Matches "de noche", "por las tardes" and "medio tiempo"; rejects "buenas noches". Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3C%3D%5E%7C%20%29%28%3F%3A%28%3F%3Ade%7Cen%20la%7Cpor%20la%7Cpor%20las%7Cen%20las%7Cin%20the%7Cat%29%20%28%3F%3Anoches%3F%7Cmananas%3F%7Ctardes%3F%7Cdia%7Cmadrugadas%3F%7Cnights%3F%7Cmornings%3F%7Cevenings%3F%7Cafternoons%3F%29%7C%28%3F%3Ade%20%7Ca%20%29%3F%28%3F%3Amedio%20tiempo%7Ctiempo%20completo%7Ctiempo%20parcial%29%7Cpart%20time%7Cfull%20time%29%28%3F%3D%20%7C%24%29 */
const SHIFT = /(?<=^| )(?:(?:de|en la|por la|por las|en las|in the|at) (?:noches?|mananas?|tardes?|dia|madrugadas?|nights?|mornings?|evenings?|afternoons?)|(?:de |a )?(?:medio tiempo|tiempo completo|tiempo parcial)|part time|full time)(?= |$)/;
/** Together with the thing. Matches "con envio" and "delivery included"; rejects "un flete", which is the thing itself. Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3C%3D%5E%7C%20%29%28%3F%3A%28%3F%3Acon%20todo%20y%7Ccon%7Cy%7Cmas%7Cincluye%7Cincluyendo%7Cincluding%7Cwith%7Cand%29%20%28%3F%3A%28%3F%3Ael%7Cthe%29%20%29%3F%28%3F%3Aenvio%7Centrega%7Cflete%7Cacarreo%7Cdelivery%7Cshipping%29%28%3F%3A%20%28%3F%3Aincluid%5Boa%5D%7Cincluded%7Ca%20domicilio%7Ca%20mi%20casa%29%29%3F%7C%28%3F%3Aenvio%7Centrega%7Cdelivery%7Cshipping%29%20%28%3F%3Aincluid%5Boa%5D%7Cincluded%29%29%28%3F%3D%20%7C%24%29 */
const BROUGHT = /(?<=^| )(?:(?:con todo y|con|y|mas|incluye|incluyendo|including|with|and) (?:(?:el|the) )?(?:envio|entrega|flete|acarreo|delivery|shipping)(?: (?:incluid[oa]|included|a domicilio|a mi casa))?|(?:envio|entrega|delivery|shipping) (?:incluid[oa]|included))(?= |$)/;
/** Matches "para mi hijo" and "for my kids"; rejects "para nino", which is how the thing is. Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3C%3D%5E%7C%20%29%28%3F%3Apara%7Cfor%29%20%28%3F%3Amis%3F%7Cmy%29%20%28%3F%3Ahij%5Boa%5Ds%3F%7Cmama%7Cpapa%7Cmadre%7Cpadre%7Cespos%5Boa%5D%7Cnovi%5Boa%5D%7Cabuel%5Boa%5Ds%3F%7Cherman%5Boa%5Ds%3F%7Cniet%5Boa%5Ds%3F%7Csobrin%5Boa%5Ds%3F%7Cbebe%7Cfamilia%7Cson%7Cdaughter%7Ckids%3F%7Cchildren%7Cmom%7Cmother%7Cdad%7Cfather%7Cwife%7Chusband%7Cbaby%7Cgrandma%7Cgrandmother%7Cgrandfather%7Csister%7Cbrother%7Cfamily%29%28%3F%3D%20%7C%24%29 */
const FOR_WHOM = /(?<=^| )(?:para|for) (?:mis?|my) (?:hij[oa]s?|mama|papa|madre|padre|espos[oa]|novi[oa]|abuel[oa]s?|herman[oa]s?|niet[oa]s?|sobrin[oa]s?|bebe|familia|son|daughter|kids?|children|mom|mother|dad|father|wife|husband|baby|grandma|grandmother|grandfather|sister|brother|family)(?= |$)/;

// The day -----------------------------------------------------------------------
const NOW = new Set(['urgente', 'urgentemente', 'ahorita', 'urgent', 'urgently', 'asap']);
const TO_A_DAY = new Set(['el', 'este', 'esta', 'para', 'de', 'del', 'on', 'for', 'this', 'by', 'next', 'proximo', 'the']);
const NOT_AFTER = new Set(['antes', 'before', 'by']);
const OF_THE_DAY = new Set(['temprano', 'mismo', 'early', 'morning', 'urgente', 'urgent']);

// Money -------------------------------------------------------------------------
const HAVE = new Set(['tengo', 'tenemos', 'have', 'dispongo', 'presupuesto', 'budget']);
const ONLY = new Set(['solo', 'solamente', 'como', 'unos', 'only', 'about', 'hasta', 'con', 'de', 'es', 'is', 'just', 'around', 'up', 'to', 'c', 'us']);
const COINS: Readonly<Record<string, string>> = { dolar: 'USD', dolares: 'USD', dollar: 'USD', dollars: 'USD', usd: 'USD', cordoba: 'NIO', cordobas: 'NIO', quetzal: 'GTQ', quetzales: 'GTQ', lempira: 'HNL', lempiras: 'HNL', colon: 'CRC', colones: 'CRC', balboa: 'PAB', balboas: 'PAB', peso: '', pesos: '' };
/** What may come after an amount without the name of its coin. "Tengo mil cosas que hacer" is no money. */
const AFTER_MONEY = new Set(['para', 'y', 'pero', 'nada', 'en', 'maximo', 'disponible', 'disponibles', 'ahorrado', 'ahorrados', 'for', 'and', 'but', 'to', 'saved']);
/** As short as the name of a thing. */
const A_NAME = 3;
/** Less than this is how many, and not how much. */
const MONEY_FROM = 50;

/** Said as a limit. Matches "hasta 500" and "no pase de"; rejects "ofrecen". Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3C%21%5Ba-z%5D%29%28%3F%3Ahasta%7Cmaximo%7Cmenos%7Cmas%20de%7Cno%20pasen%3F%7Cno%20suba%7Cno%20cuesten%3F%7Cno%20valgan%3F%7Cdebajo%7Cabajo%7Ctope%7Cup%20to%7Cunder%7Cbelow%7Cless%20than%7Cmax%29%28%3F%21%5Ba-z%5D%29 */
const CUE = /(?<![a-z])(?:hasta|maximo|menos|mas de|no pasen?|no suba|no cuesten?|no valgan?|debajo|abajo|tope|up to|under|below|less than|max)(?![a-z])/;

/** Spaces where something was taken out. Matches "  "; rejects " ". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cs%7B2%2C%7D */
const GAPS = /\s{2,}/g;
/** A comma that was left alone. Matches " ," and ", ,"; rejects "a, b". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%3F%3A%5Cs%2B%5B%2C%3B%5D%29%2B */
const LEFT_COMMAS = /(?:\s+[,;])+/g;
/** What hangs at an edge. Matches the ", y" of ", y"; rejects "casa". Tester: https://regex101.com/?flavor=javascript&flags=gi&regex=%5E%28%3F%3A%5B%5Cs%2C%3B.%27%E2%80%99%5D%7C%28%3F%3Ay%7Cpero%7Cand%7Cbut%29%5Cs%29%2B%7C%28%3F%3A%5B%5Cs%2C%3B.%5D%7C%5Cs%28%3F%3Ay%7Cpero%7Cand%7Cbut%29%28%3F%3D%5B%5Cs%2C%3B.%5D%2A%24%29%29%2B%24 */
const EDGES = /^(?:[\s,;.'’]|(?:y|pero|and|but)\s)+|(?:[\s,;.]|\s(?:y|pero|and|but)(?=[\s,;.]*$))+$/gi;

/** `country`: theirs, when it is known: there are three called Granada. */
export function detailsIn(text: string, towns: Towns, { today, country }: { today: Date; country?: string }): Details {
  const written = text.normalize('NFC').replace(/\s+/g, ' ').trim();
  const pieces = piecesOf(written);
  const said = pieces.map((piece) => piece.said);
  const gone = new Set<number>();
  const take = (from: number, to: number) => { for (let i = Math.max(0, from); i < to; i += 1) gone.add(i); };
  const raw = (from: number, to: number) => written.slice(pieces[from]!.from, pieces[to - 1]!.to);
  /** Where a phrase is, in pieces. */
  const starts: number[] = [];
  let line = '';
  for (const word of said) { starts.push(line.length ? line.length + 1 : 0); line += `${line ? ' ' : ''}${word}`; }
  const phrase = (pattern: RegExp): [number, number] | null => {
    const match = pattern.exec(line);
    if (!match) return null;
    const from = starts.indexOf(match.index);
    const to = starts.filter((start) => start < match.index + match[0].length).length;
    return from < 0 || Array.from({ length: to - from }, (_, i) => from + i).some((i) => gone.has(i)) ? null : [from, to];
  };
  const details: Details = { bare: written };

  for (const { role, town, start, end } of placesIn(pieces, towns, country)) { if (details[role]) continue; details[role] = town; take(start, end); }
  const daily = phrase(BACK_DAILY);
  if (daily) { details.daily = true; take(...daily); }
  const week = phrase(WEEK);
  if (week) { details.days = raw(...week); take(...week); }
  const shift = phrase(SHIFT);
  if (shift) { details.hours = raw(...shift); take(...shift); }
  const brought = phrase(BROUGHT);
  // "Delivery" alone is the thing itself.
  if (brought && brought[1] - brought[0] < pieces.length) { details.delivery = true; take(...brought); }
  const whom = phrase(FOR_WHOM);
  if (whom) { details.whom = raw(...whom); take(...whom); }

  const now = said.findIndex((word) => NOW.has(word));
  const day = week ? null : dayIn(written, today, 'future');
  const first = day && day.used.length ? Math.min(...day.used) : -1;
  // "Los sábados" is every one of them, and "en diciembre" a month.
  if (day && day.date >= today && first >= 0 && !gone.has(first) && !['los', 'las', 'cada', 'every', 'en', 'in'].includes(said[first - 1] ?? '')) {
    let [from, to] = [first, Math.max(...day.used) + 1];
    while (TO_A_DAY.has(said[from - 1] ?? '') || NOT_AFTER.has(said[from - 1] ?? '')) from -= 1;
    while (OF_THE_DAY.has(said[to] ?? '')) to += 1;
    details.when = { date: iso(day.date), ...(said.slice(from, first).some((word) => NOT_AFTER.has(word)) ? { by: true } : {}) };
    take(from, to);
  }
  if (now >= 0 && !gone.has(now)) { details.when ??= { date: iso(today) }; take(now, now + 1); }

  for (const { value, at, end, unit, percent, people, size, watts } of read(written).quantities) {
    if (value < MONEY_FROM || unit || percent || people || size || watts) continue;
    let from = at;
    while (said[from - 1] === '$' || ONLY.has(said[from - 1] ?? '')) from -= 1;
    if (!HAVE.has(said[from - 1] ?? '')) continue;
    from -= 1;
    if (SELF.has(said[from - 1] ?? '')) from -= 1;
    const named = COINS[said[end] ?? ''];
    if (named === undefined && said[at - 1] !== '$' && said[end] !== undefined && !AFTER_MONEY.has(said[end]!) && !written.slice(pieces[end - 1]!.to, pieces[end]!.from).includes(',')) continue;
    const coin = named ?? (said.slice(from, at).includes('us') ? 'USD' : said[at - 1] === '$' && said[at - 2] !== 'c' ? '$' : undefined);
    details.most = value;
    if (coin) details.coin = coin;
    take(from, named !== undefined ? end + 1 : end);
    break;
  }

  const left = [...written].map((letter, i) => (pieces.some((piece, k) => gone.has(k) && i >= piece.from && i < piece.to) ? ' ' : letter)).join('');
  const clean = (rest: string) => rest.replace(GAPS, ' ').replace(LEFT_COMMAS, ',').replace(EDGES, '').trim();
  details.bare = clean(left);
  // "Hasta 25 mil", "que no pase de 150 dólares": the search reads those by itself (search/understand.ts).
  if (details.most === undefined) {
    const look = inMessage(details.bare);
    const part = look.parts.find(({ kind }) => kind === 'most' || kind === 'least' || kind === 'between');
    // An amount that is only named is what they have to spend beside a thing ("celular 100 dólares"), and not in "me ofrecen 1500 dólares por empacar".
    if (part && (part.kind !== 'most' || CUE.test(plain(details.bare)) || (wantedIn(part.rest).split(' ').length <= A_NAME && mainOf(inMessage(part.rest))?.thing))) {
      if (look.most !== undefined) details.most = look.most;
      if (look.least !== undefined) details.least = look.least;
      if (look.coin) details.coin = look.coin;
      details.bare = clean(part.rest);
    }
  }
  return details;
}

/** Whether they said anything besides the thing. */
export const hasDetails = ({ bare: _, ...told }: Details): boolean => Object.keys(told).length > 0;
