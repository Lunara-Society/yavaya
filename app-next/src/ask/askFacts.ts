import { ZONES } from '../engine/zones.ts';
import { hasMedical, isHere, MEDICAL_TOOLS } from '../hub/medical.ts';
import { homeOf } from '../hub/rooms.ts';
import type { Screen } from '../roxi/driver.ts';
import { amountIn, capitalise, priceOf, TITLE_MAX } from '../shop/paste.ts';
import { ASK, BACK, CUES, FILLERS, HURT, PARTS } from '../words/ask.ts';
import { DISTRICTS } from '../words/hubs.ts';
import { GUIDES } from '../words/aid.ts';
import { topicOf } from '../salud/aidFacts.ts';
import { fromStart, isWhole, startOf } from '../vitals/heardFacts.ts';
import { written } from '../vitals/vitalsFacts.ts';
import { roomIn } from './answers.ts';
import { machineOf } from '../inside/insideFacts.ts';
import { knowing, listen, plain, readCues, says, scoreOf, type Cue, type Token } from './listen.ts';

/**
 * "¿Qué necesitás?": from what somebody says to the tool that helps, with what they already said filled in. No server and
 * no guess of its own: it knows the words in words/ask.ts and nothing else, and says so when it does not understand.
 */
export type Hit = {
  /** Its words and its icon are the tool's (words/hubs.ts), unless `title` and `line` say something closer. */
  id: string;
  title?: string;
  line?: string;
  screen: Screen;
  score: number;
};

const ENOUGH = 2;
/**
 * Without the medical tools, whoever hurts or worries about their health is still led to people: somebody who goes with them to
 * the doctor, and the numbers to call. What the missing tools listen for counts a little less there than what is their own.
 */
const less = (cues: readonly Cue[], by: number): Cue[] => cues.map(({ weight, words }) => ({ weight: Math.max(ENOUGH, weight - by), words }));
const missing = hasMedical ? [] : MEDICAL_TOOLS.flatMap((id) => readCues(CUES[id] ?? []));
const LED: Record<string, readonly Cue[]> = hasMedical ? {} : { company: less(missing, 1), emergency: [...less(missing, 2), ...readCues(HURT)] };
const RULES: ReadonlyArray<{ id: string; cues: readonly Cue[] }> = Object.entries(CUES).filter(([id]) => isHere(id)).map(([id, lines]) => ({ id, cues: [...readCues(lines), ...(LED[id] ?? [])] }));
/** Every word the tools listen for. */
const KNOWN = RULES.flatMap(({ cues }) => cues.flatMap(({ words }) => words));
const MOST = 4;

/** Spaces between words. Matches the gap in "una  moto". Tester: https://regex101.com/?flavor=javascript&regex=%5Cs%2B */
const GAPS = /\s+/;
/** What is around a word and is not part of it. Matches "¿" and "?" in "¿moto?"; rejects letters and digits. Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5E%5B%5E%5Cp%7BL%7D%5Cp%7BN%7D%5D%2B%7C%5B%5E%5Cp%7BL%7D%5Cp%7BN%7D%5D%2B%24 */
const AROUND = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
// In a search, money can be a separate word and an initial minus can exclude a term.
const AROUND_PRODUCT = /^[^\p{L}\p{N}\p{Sc}-]+|[^\p{L}\p{N}\p{Sc}]+$/gu;
const FILLER = new Set(FILLERS);
const isFiller = (word: string) => FILLER.has(plain(word)) || plain(word).startsWith('barat');

/** Where one thing ends and another begins. Matches ", " and " pero " in "vendo mi casa, pero"; rejects "para" and the "," of "1,200". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5B%2C%3B.%5D%28%3F%3A%5Cs%7C%24%29%7C%5Cs%28%3F%3Apero%7Cporque%7Cy%5Cs%2Bno%29%5Cs */
const CLAUSE = /[,;.](?:\s|$)|\s(?:pero|porque|y\s+no)\s/i;

/** The thing itself, without the words around it: "busco una refri barata" is "refri". */
export function thingIn(text: string, shopping = false): string {
  const words = (text.split(CLAUSE)[0] ?? '').split(GAPS).map((word) => word.replace(shopping ? AROUND_PRODUCT : AROUND, '')).filter(Boolean);
  const first = words.findIndex((word) => !isFiller(word));
  const last = words.findLastIndex((word) => !isFiller(word));
  return first < 0 ? '' : words.slice(first, last + 1).join(' ');
}

// Strip only an initial instruction. Leave the town and budget for the server's matcher.
const GREETING = /^(?:[¿¡]*hola[\s,]+)?[¿¡]*(?:roxi[\s,]+)?/iu;
const WAIT_FOR = /^(?:me\s+)?avis(?:ame|enme|eme|as|a|en|ar|arme)\s+(?:(?:si|cuando)\s+)?(?:alguien\s+)?(?:hay(?:a)?|apare(?:ce|cen|zca|zcan)|vend(?:e|en|a|an)|publi(?:ca|can|que|quen))\s+/;
const ASK_ALERT = /^(?:(?:quiero|necesito|crea(?:me)?)\s+)?(?:una\s+)?alerta\s+(?:de|para)\s+|^lo\s+busco\s+/;
const COMPARE = /^(?:(?:quiero|quisiera|necesito)\s+)?compar(?:ar|ame|a)\s+(?:dos\s+|2\s+)?(?:precios?\s+de\s+)?/;
function productRequest(text: string, alert = false) {
  const request = text.trim().normalize('NFC').replace(GREETING, '');
  const lower = plain(request);
  const prefix = alert ? WAIT_FOR.exec(lower) ?? ASK_ALERT.exec(lower) : COMPARE.exec(lower);
  return thingIn(request.slice(prefix?.[0].length ?? 0), true).slice(0, 80);
}

/**
 * The price that closes a sentence. Matches "a 1500" in "vendo bici a 1500" and "en C$ 1,200 córdobas"; rejects "en Masaya".
 * Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%5Cs%28%3F%3Aa%7Cen%7Cpor%29%5Cs%2B%28%3F%3AC%5C%24%7CUS%5C%24%7C%5C%24%7C%E2%82%A1%7CQ%7CL%29%3F%5Cs*%28%5Cd%5B%5Cd.%2C%5D*%29%5Cs*%5Cp%7BL%7D*%5B.%21%5D*%24
 */
const CLOSING_PRICE = /\s(?:a|en|por)\s+(?:C\$|US\$|\$|₡|Q|L)?\s*(\d[\d.,]*)\s*\p{L}*[.!]*$/iu;

/** What is being sold and for how much, as the sell form wants it. */
export function saleIn(text: string): { title: string; price: string } {
  const closing = CLOSING_PRICE.exec(text);
  const title = capitalise(thingIn(closing ? text.slice(0, closing.index) : text)).slice(0, TITLE_MAX);
  return { title, price: priceOf(text) ?? (closing ? String(Math.round(amountIn(closing[1]!))) : '') };
}

/** The part of the body that hurts, as a zone of the 3D body; null when they did not say, or did not say which side. */
export function partIn(said: readonly Token[]): { zone: number | null; part: string } | null {
  const is = (words: readonly string[]) => says(said, words);
  if (is([BACK.said])) return { zone: [BACK.low, BACK.high].find((half) => is(half.said))?.zone ?? null, part: BACK.name };
  const found = PARTS.find((item) => is(item.said));
  if (!found) return null;
  const part = capitalise(found.said[0]!);
  if (typeof found.zone === 'number') return { zone: found.zone, part };
  const sides = found.zone.filter((_, side) => is([SIDES[side]!]));
  return { zone: sides[0] ?? null, part };
}
const SIDES = ['izquierd*', 'derech*'] as const;

/** Who a candle is for. Matches "mi abuela" in "una vela para mi abuela". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%5Cb%28%3F%3Apara%7Cpor%29%5Cs%2B%28.%2B%3F%29%5B.%21%3F%5D*%24 */
const FOR_WHOM = /\b(?:para|por)\s+(.+?)[.!?]*$/iu;

/** The screen for each, with what was said already in it. */
function hitFor(id: string, text: string, said: readonly Token[], near?: string): Omit<Hit, 'score'> {
  const [kind, where] = id.split(':');
  if (kind === 'board' && where) return { id: 'board', line: ASK.boardOf[where], screen: { kind: 'tool', district: where, tool: 'board', with: where } };
  if (kind === 'room' && where) return { id: 'room', title: ASK.roomOf[where], line: DISTRICTS[where]?.line, screen: { kind: 'hub', district: where } };
  const special = SPECIAL[id]?.(text, said);
  const tool = { kind: 'tool', district: homeOf(id, near), tool: id } as const;
  return { id, screen: special?.with ? { ...tool, with: special.with } : tool, ...special?.hit };
}

type Special = { with?: string; hit?: Partial<Omit<Hit, 'id' | 'score'>> };
const SPECIAL: Record<string, (text: string, said: readonly Token[]) => Special> = {
  sell: (text) => { const { title, price } = saleIn(text); return { hit: { screen: { kind: 'sell', fields: { ...(title ? { title } : {}), ...(price ? { price } : {}) } }, ...(title ? { title: ASK.sell(title), line: ASK.sellLine(price) } : {}) } }; },
  shop: (text) => { const query = productRequest(text); return { hit: { screen: { kind: 'shop', query }, ...(query ? { title: ASK.search(query), line: ASK.searchLine } : {}) } }; },
  mine: () => ({ hit: { screen: { kind: 'mine' } } }),
  fiado: () => ({ hit: { screen: { kind: 'fiado' } } }),
  sheet: (_text, said) => { const part = partIn(said); return part?.zone ? { with: String(part.zone), hit: { line: ASK.marked(ZONES[part.zone] ?? part.part) } } : {}; },
  works: (text) => ({ with: roomIn(text)?.join('x') }),
  aid: (text) => { const topic = topicOf(text); return topic ? { with: topic, hit: { title: GUIDES[topic].title, line: ASK.aidLine } } : {}; },
  vitals: (text) => { const start = startOf(text); const heard = fromStart(start); return start ? { with: start, ...(heard && isWhole(heard) ? { hit: { line: ASK.vitalsLine(written(heard)) } } : {}) } : {}; },
  inside: (_text, said) => { const start = machineOf((word) => says(said, [word])); return start ? { with: start.with, ...(start.line ? { hit: { title: start.title, line: start.line } } : {}) } : {}; },
  candle: (text) => ({ with: FOR_WHOM.exec(text)?.[1] }),
  wanted: (text) => ({ with: productRequest(text, true) || undefined }),
};

/** What helps with what was said, the surest first. Empty only when nothing was said. */
export function understand(text: string, near?: string): Hit[] {
  const said = knowing(listen(text), KNOWN);
  if (said.length === 0) return [];
  const declineAlert = /\bno\s+(?:me\s+)?avis|\bno\s+quiero\s+(?:una\s+)?alerta\b/.test(plain(text));
  const rules = declineAlert ? RULES.filter(rule => rule.id !== 'wanted') : RULES;
  const found = rules.map(({ id, cues }) => ({ id, score: scoreOf(cues, said) })).filter(({ score }) => score >= ENOUGH).sort((a, b) => b.score - a.score).slice(0, MOST);
  return found.map(({ id, score }) => ({ score, ...hitFor(id, text, said, near) }));
}

/** The district a hit lives in: where the compass points. */
export const districtOf = ({ screen }: Hit): string => ('district' in screen ? screen.district : 'mercado');
