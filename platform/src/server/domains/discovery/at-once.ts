import 'server-only';
import type { MessageKey, Translator } from '@/i18n';
import type { Locale } from '@/i18n/config';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { EMERGENCY } from '@/server/domains/roxi/guides/facts';
import { talkWithCare } from '@/server/domains/roxi/writing/care';
import { glance } from '@/server/domains/roxi/writing/glance';
import { guideLink, reply, type Reply } from '@/server/domains/roxi/writing/reply';
import type { About } from '@/server/domains/roxi/writing/talk';
import { isClosed } from '@/config/app-store';
import { mainOf, understand } from '@/server/search/understand';
import { ofAWord } from '@/server/domains/roxi/school/play';
import { doorOf } from '@/ui/plaza/ask';
import { houseOf } from '@/ui/plaza/houses';
import type { Answer } from '@/ui/ciudad/answer';
import { lookEverywhere, type Everywhere } from './everywhere';

/**
 * The one box of the home page, answered where it is (docs/LOOK.md, "The box"). It joins what was already here and used to be
 * behind a page each: what Roxi knows exactly (writing/glance.ts), what people have published in every district
 * (everywhere.ts), and the page that is for what they wrote (ui/plaza/ask.ts). Nothing in it is new knowledge, and no machine
 * of anybody else's is asked.
 *
 * Nothing that they write is kept: it comes in the body, which no log writes down, and is forgotten.
 */
export type AskedAtOnce = { said: string; t: Translator; locale: Locale; /** The member who asks, for what only members may see. */ viewerId: string | null; place: { code: string; name: string } | null; /** By their clock or their place, for prices and emergency numbers. */ country?: string; /** False from Google Play's app, where Roxi's pages do not exist. */ talk: boolean; now: Date; timeZone: string };

/** Longer than this, it is told to somebody, and not a thing to look for. */
const WORDS_OF_A_SEARCH = 5;
const LINES = 4;

/** The countries whose clock is only theirs. Whoever asks the price of rice means the one of their own market. */
const CLOCKS: Readonly<Record<string, string>> = { 'America/Managua': 'ni', 'America/Guatemala': 'gt', 'America/El_Salvador': 'sv', 'America/Tegucigalpa': 'hn', 'America/Costa_Rica': 'cr', 'America/Panama': 'pa', 'America/Belize': 'bz' };
/** The country of the place that they chose, or the one of their telephone's clock; none when neither says it. */
export function countryOf(place: string | null, timeZone: string): string | undefined {
  const chosen = place?.split('.')[1];
  return chosen && chosen in EMERGENCY ? chosen : CLOCKS[timeZone];
}

const asSaid = ({ lines, tone, rows, small, phones, everywhere, links, chips }: Reply): Answer['says'] => ({
  lines: lines.slice(0, LINES), links: links.map(({ label, href }) => ({ label, href })), chips,
  ...(tone ? { tone } : {}), ...(rows?.length ? { rows: rows.map(({ label, amount }) => ({ label, amount })) } : {}), ...(small ? { small } : {}), ...(phones?.length ? { phones } : {}), ...(everywhere?.length ? { everywhere } : {}),
});

/** Which part of what they asked had to be given up, in the words that Roxi uses for it. */
function noteOf({ step, respelled, elsewhere }: Everywhere, said: string, locale: Locale, place: string | null): string | undefined {
  const { search } = writingWords(locale);
  const where = elsewhere ? null : place;
  const parts = [
    ...(elsewhere ? [`${search.none(said, place)} ${search.elsewhere}`] : []),
    ...respelled.map(({ from, to }) => search.respelled(from, to)),
    ...(step === 'any_price' ? [search.anyPrice(where)] : step === 'closest' ? [search.closest(where)] : []),
  ];
  return parts.length ? parts.join(' ') : undefined;
}

export async function answerAtOnce(executor: Executor, asked: AskedAtOnce): Promise<Answer> {
  const { t, locale, talk, now, timeZone, place, viewerId } = asked;
  const said = asked.said.replace(/\s+/g, ' ').trim();
  const few = said.split(' ').length <= WORDS_OF_A_SEARCH;
  const country = asked.country;
  const about: About = { locale, today: new Date(`${now.toLocaleDateString('en-CA', { timeZone })}T00:00:00Z`), place: 'web', ...(country ? { country } : {}) };
  const who = { locale, place: 'web' as const, now, timeZone };
  const hers = talk ? await glance(executor, said, about, who) : null;

  if (hers?.is === 'said' && hers.say?.do === 'danger') return { urgent: true, says: asSaid(hers.reply), found: [] };

  const known = doorOf(said);
  const door = known && (talk || !known.tool || !isClosed(known.href)) ? known : null;
  const [everywhere, price] = await Promise.all([
    few && hers?.say?.do !== 'scam' ? lookEverywhere(executor, { t, locale, viewerId, query: said, exactly: door !== null, ...(place ? { placeCode: place.code } : {}) }) : null,
    talk && few ? priceOf(executor, said, about, who) : null,
  ]);
  const answer: Answer = { found: [] };
  if (everywhere?.found.length) {
    answer.found = everywhere.found.map(({ house, things, more, see }) => ({ house, name: t(houseOf(house)!.name), things, ...(more ? { see } : {}) }));
    const note = noteOf(everywhere, said, locale, place?.name ?? null);
    if (note) answer.note = note;
  }
  if (door) answer.door = { ...(door.house ? { house: door.house } : {}), href: door.href, label: t((door.trade ? `services.category.${door.trade}` : door.tool ? `plaza.everyday.${door.tool}` : door.href === '/bus' ? 'plaza.everyday.bus' : houseOf(door.house)!.name) as MessageKey) };

  if (price) answer.says = asSaid(price);
  else if (hers?.is === 'said') {
    // A guide is a page to read: here it is only its name. Whatever she answers in a line or a number, she answers.
    if (hers.say?.do === 'guide' && hers.reply.guide) answer.guide = { label: hers.reply.guide.title, href: guideLink(hers.say.id, locale, country).href };
    // What only sounded like something, in a word or two, is not talked about: "bicicleta" is not a question to a seller.
    else if (!(few && hers.say?.do === 'words' && (answer.found.length || door || ofAWord(hers.say, said)))) answer.says = asSaid(hers.reply);
  } else if (hers?.is === 'hers') answer.hers = true;
  // Said only of a thing, or of what nobody here understood: "cédula" is not for sale, and has its guide.
  if (few && !answer.found.length && !door && !answer.says && !answer.hers && (!answer.guide || mainOf(understand(said))?.thing)) answer.none = writingWords(locale).search.none(said, place?.name ?? null);
  return answer;
}

/** "Arroz", by itself, is what it costs as much as where to buy it: the price of their country's own office, when it has one. */
async function priceOf(executor: Executor, said: string, about: About, who: Parameters<typeof reply>[2]): Promise<Reply | null> {
  if (!about.country) return null;
  const say = talkWithCare([about.locale === 'es' ? `cuánto cuesta ${said}` : `how much is ${said}`], about);
  if (say.do !== 'food' || say.basket) return null;
  const priced = await reply(executor, { ...say, country: about.country }, who);
  return priced.small ? { ...priced, chips: [] } : null;
}
