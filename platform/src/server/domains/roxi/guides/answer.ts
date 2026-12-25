import type { Locale } from '@/i18n/config';
import { guidesContent } from '@/i18n/guides';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { CA4, CONSUMER_LINES, EMERGENCY, isPaperCountry, NI_TO_CR_VISA, PAPER_COUNTRIES, PAPER_FACTS, READ, SCAM_SOURCES, STORM_SOURCES, TRAVEL_SOURCES, type Paper, type PaperFact, type Price } from './facts';
import { findGuides, guide, GUIDE_IDS, type Guide, type GuideId } from './library';
import { isPayCountry, LABOUR_OFFICES, PAY_COUNTRIES, vacationDays } from './pay';
import { longDay } from './sum-answer';

/**
 * One answer for everybody who asks: the page (/roxi/guias), Roxi by voice
 * (/api/roxi/guides) and a member's own assistant (the connector). The sums
 * are in sum-answer.ts, because those also run in the browser.
 */
/** What a guide knows about one country, in words. */
export type FactBlock = { title: string; prices?: Array<{ label: string; amount: string }>; lines: string[]; phones?: Array<{ label: string; number: string; link?: string }>; web?: string; note?: string; sources: readonly string[] };

/** Where the dollar is the money of every day. Anywhere else "$" alone could be read as their own. */
const DOLLAR_AT_HOME = ['sv', 'pa'];
const write = (price: Price, country: string | undefined, locale: Locale): string => `${price.currency === 'USD' && !DOLLAR_AT_HOME.includes(country ?? '') ? 'US' : ''}${formatLocalPrice(Math.round(price.amount * 100), price.currency, locale)}`;
const priced = (prices: readonly Price[], country: string, locale: Locale) => {
  const words = guidesContent(locale);
  return prices.map((price) => ({ label: words.prices[price.key], amount: price.amount === 0 ? words.ui.free : write(price, country, locale) }));
};

/** The countries a guide knows something about. None, when what it says holds everywhere. */
export function countriesOf({ facts }: Guide): readonly string[] {
  if (facts === 'id' || facts === 'birth' || facts === 'passport' || facts === 'record') return PAPER_COUNTRIES;
  if (facts === 'pay') return PAY_COUNTRIES;
  if (facts === 'consumer') return Object.keys(CONSUMER_LINES);
  if (facts === 'emergency') return Object.keys(EMERGENCY);
  if (facts === 'border' || facts === 'child_travel') return PAPER_COUNTRIES;
  return [];
}

/** `country`: "ni". Without one, only what holds everywhere. */
export function factsOf(id: GuideId, country: string | undefined, locale: Locale): FactBlock[] {
  const words = guidesContent(locale);
  const { facts } = guide(id);
  const checked = words.ui.checked(longDay(READ, locale));
  if (!facts) return [];
  if (facts === 'id' || facts === 'birth' || facts === 'passport' || facts === 'record') {
    if (!isPaperCountry(country)) return [];
    const fact: PaperFact = PAPER_FACTS[country][facts as Paper];
    return [{ title: words.countries[country]!, prices: priced(fact.prices, country, locale), lines: [words.papers[country][facts]], web: fact.web, note: fact.prices.length ? checked : words.ui.notConfirmed, sources: fact.sources }];
  }
  if (facts === 'pay') {
    if (!isPayCountry(country)) return [];
    const office = LABOUR_OFFICES[country];
    const helps: FactBlock = { title: words.ui.office, lines: office.phone ? [] : [office.name, words.ui.noPhone], phones: office.phone ? [{ label: office.name, number: office.phone }] : undefined, web: office.web, note: checked, sources: office.web ? [office.web] : [] };
    if (id !== 'vacation') return [helps];
    const first = vacationDays(country, 1);
    // Some laws give more with the years: said, because "12" alone would be wrong for whoever has been there for ten.
    const grows = vacationDays(country, 10).days > first.days;
    return [{ title: words.ui.theLaw, lines: [`${words.ui.lawDays(first.days, first.working)}${grows ? ` ${words.ui.growing}` : ''}`, `${first.law}.`], sources: [] }, helps];
  }
  if (facts === 'consumer') {
    const line = isPayCountry(country) ? CONSUMER_LINES[country] : undefined;
    if (!line) return [];
    return [{ title: words.ui.office, lines: line.phone ? [] : [line.office, words.ui.noPhone], phones: [...(line.phone ? [{ label: line.office, number: line.phone }] : []), ...(line.whatsapp ? [{ label: 'WhatsApp', ...line.whatsapp }] : [])], web: line.web, note: checked, sources: [line.source] }];
  }
  if (facts === 'emergency') {
    const lines = country ? EMERGENCY[country] : undefined;
    if (!lines) return [];
    return [{ title: words.countries[country!]!, lines: [words.emergency.tell], phones: [{ label: words.emergency.ambulance, number: lines.ambulance }, { label: words.emergency.police, number: lines.police }, { label: words.emergency.fire, number: lines.fire }], sources: [] }];
  }
  if (facts === 'storm') return (['now', 'bag', 'after'] as const).map((part) => ({ title: words.storm[part].title, lines: [...words.storm[part].steps], sources: part === 'after' ? STORM_SOURCES : [] }));
  if (facts === 'scam') return [{ title: words.scam.title, lines: [...words.scam.signs], sources: [] }, { title: words.scam.doneTitle, lines: [...words.scam.done], sources: SCAM_SOURCES }];
  // Crossing a border, alone or as a child.
  const { border } = words;
  const inside = (CA4 as readonly string[]).includes(country ?? '');
  const child = facts === 'child_travel';
  const visa = NI_TO_CR_VISA.map((price) => write(price, 'ni', locale));
  const nica = !country || country === 'ni';
  return [{
    title: border.title,
    lines: child
      ? [border.minors, ...(nica ? [border.niMinors] : [])]
      : [...(inside || !country ? [border.ca4] : []), ...(country === 'hn' || !country ? [border.ca4Honduras] : []), border.minors, border.costaRica, ...(nica ? [border.costaRicaCost(visa[0]!, visa[1]!)] : []), border.panama, border.work],
    note: checked, sources: TRAVEL_SOURCES,
  }];
}

/** For a model: what a person would read on the page, and what is hers to do. Compact, because every word is read aloud or paid for. */
export function guideForRoxi(id: GuideId, country: string | undefined, locale: Locale) {
  const entry: Guide = guide(id);
  const { title, steps } = guidesContent(locale).guides[id];
  const facts = factsOf(id, country, locale).map(({ title: about, prices, lines, phones, web, note }) => ({ about, ...(prices?.length ? { prices: prices.map(({ label, amount }) => `${label}: ${amount}`) } : {}), lines, ...(phones?.length ? { phones } : {}), ...(web ? { web } : {}), ...(note ? { note } : {}) }));
  return {
    guide: id, title, steps,
    ...(entry.ask ? { find_out_first: entry.ask } : {}),
    do: entry.make,
    ...(entry.never ? { never: entry.never } : {}),
    ...(entry.keep ? { offer_to_remember: entry.keep } : {}),
    ...(entry.sum ? { sum: entry.sum } : {}),
    ...(entry.letter ? { paper: entry.letter } : {}),
    ...(facts.length ? { facts } : entry.facts ? { facts_need_country: true } : {}),
    ...(entry.open ? { page: entry.open } : {}),
    read_it_at: `/roxi/guias/${id}`,
  };
}

/** Every guide by name with when to use it, for the description of the tool that opens them. */
export const guideIndex = (locale: Locale): string => GUIDE_IDS.map((id) => `${id}: ${guidesContent(locale).guides[id].title}`).join('; ');
export { findGuides };
