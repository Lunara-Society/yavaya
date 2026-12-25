import { aidWords } from '@/i18n/aid';
import { guidesContent } from '@/i18n/guides';
import type { Locale } from '@/i18n/config';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { ageFits, AID_FOR, AID_READ, AIDS, aidsIn, isNews, type AidId } from '../guides/aid';
import type { FactBlock } from '../guides/answer';
import { PAY_COUNTRIES } from '../guides/pay';
import { longDay } from '../guides/sum-answer';
import type { AidQuestion } from './aid';
import { NOTHING, type Reply } from './reply-known';

/** What a government gives, said to whoever asks (docs/roxi/AID.md). It is never promised: the office decides. */
export const AID_PAGE = '/roxi/ayudas';
/** Where the dollar is the money of every day; anywhere else it is said whose dollars they are. */
const DOLLAR_AT_HOME = ['sv', 'pa'];

export function aidAmount(id: AidId, locale: Locale): string | null {
  const { gives } = AIDS[id];
  if (!gives) return null;
  const words = aidWords(locale);
  const money = (amount: number) => `${gives.currency === 'USD' && !DOLLAR_AT_HOME.includes(id.slice(0, 2)) ? 'US' : ''}${formatLocalPrice(Math.round(amount * 100), gives.currency, locale)}`;
  return gives.upTo ? words.range(money(gives.amount), money(gives.upTo)) : money(gives.amount);
}
export const aidEach = (id: AidId, locale: Locale): string => (AIDS[id].gives ? aidWords(locale).each[AIDS[id].gives.each] : '');

export function answerAid(say: AidQuestion & { again?: boolean; country?: string }, locale: Locale, now: Date): Reply {
  const words = aidWords(locale);
  const { countries } = guidesContent(locale);
  if (!say.who) return { ...NOTHING, lines: [say.again ? words.again : '', words.askWho].filter(Boolean), chips: AID_FOR.map((who) => words.who[who]), pick: true };
  if (!say.country) return { ...NOTHING, lines: [words.askCountry], chips: PAY_COUNTRIES.map((country) => countries[country]!) };
  const country = countries[say.country] ?? say.country;
  const all = { label: words.all(country), href: `${AID_PAGE}?pais=${say.country}` };
  // The ones that the age rules out go last: whoever is 62 in Mexico wants to read first the one that is for them.
  const found = aidsIn(say.country, say.who).map((id) => ({ id, age: ageFits(AIDS[id], say.age) }));
  found.sort((a, b) => Number(typeof a.age === 'object' && a.age !== null) + Number(a.age === 'late') - Number(typeof b.age === 'object' && b.age !== null) - Number(b.age === 'late'));
  if (!found.length) return { ...NOTHING, lines: [words.none(country)], links: [{ label: words.people, href: '/community' }, ...(say.who === 'food' ? [{ label: words.near, href: '/hoy' }] : []), ...(aidsIn(say.country).length ? [all] : [])] };
  const facts = found.map(({ id, age }): FactBlock => {
    const { name, what, take, where, know } = words.aids[id];
    const { door, phone, extension, whatsapp, web, from, to, sources } = AIDS[id];
    const amount = aidAmount(id, locale);
    return {
      title: name,
      ...(amount ? { prices: [{ label: words.page.gives, amount: `${amount} ${aidEach(id, locale)}` }] } : {}),
      lines: [age === 'yes' ? words.fits : age === 'late' ? words.late(to!) : age ? words.early(age.early, from!) : '', what, take ? `${words.page.take}: ${take[0]!.toLocaleLowerCase('es')}${take.slice(1)}` : '', where ? `${words.page.where}: ${where[0]!.toLocaleLowerCase('es')}${where.slice(1)}` : '', words.door[door], know && isNews(AIDS[id], now) ? know : ''].filter(Boolean),
      ...(phone || whatsapp ? { phones: [...(phone ? [{ label: [words.page.call, extension ? words.extension(extension) : ''].filter(Boolean).join(', '), number: phone }] : []), ...(whatsapp ? [{ label: 'WhatsApp', ...whatsapp }] : [])] } : {}),
      ...(web ? { web } : {}),
      sources,
    };
  });
  return { ...NOTHING, lines: [], facts, factsFirst: true, small: `${words.care} ${words.read(longDay(AID_READ, locale))}`, links: [all] };
}
