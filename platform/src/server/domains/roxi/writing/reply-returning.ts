import type { Locale } from '@/i18n/config';
import { guidesContent } from '@/i18n/guides';
import { returnWords } from '@/i18n/returning';
import type { FactBlock } from '../guides/answer';
import { RETURN_COUNTRIES, RETURN_FOUND, RETURN_IDS, RETURN_READ, RETURN_STEPS, stepsIn, stillNews, type ReturnId, type ReturnTopic } from '../guides/returning';
import { longDay } from '../guides/sum-answer';
import type { PayCountry } from '../guides/pay';
import { guideLink, NOTHING, type Reply } from './reply-known';
import type { ReturnQuestion } from './returning';

/** The first day, week and month of whoever came back (docs/roxi/RETURN.md), said to them or to whoever waits for them. */
export const RETURN_PAGE = '/roxi/volvi';
/** What she offers next, in this order, and only what there is. */
const NEXT: readonly ReturnTopic[] = ['papers', 'work', 'wages', 'things', 'find'];
/** The children who go to school may have been born there, which asks for one more paper. */
const isAbout = (id: ReturnId, topic?: ReturnTopic): boolean => RETURN_STEPS[id].topic === topic || (topic === 'school' && RETURN_STEPS[id].topic === 'children');
const THERE = RETURN_IDS.filter((id) => RETURN_STEPS[id].when === 'there');

export function answerReturn(say: ReturnQuestion & { country?: string }, locale: Locale, now: Date): Reply {
  const words = returnWords(locale);
  const { countries } = guidesContent(locale);
  const { topic, waits } = say;
  const country = say.country as PayCountry | undefined;
  const block = (id: ReturnId): FactBlock => {
    const { name, what, know } = words.steps[id];
    const { phones, whatsapp, web, sources } = RETURN_STEPS[id];
    return {
      title: name,
      lines: [what, know && stillNews(RETURN_STEPS[id], now) ? `${words.page.changed}: ${know}` : ''].filter(Boolean),
      ...(phones || whatsapp ? { phones: [...(phones ?? []).map((number) => ({ label: words.page.call, number })), ...(whatsapp ? [{ label: 'WhatsApp', ...whatsapp }] : [])] } : {}),
      ...(web ? { web } : {}),
      sources: [...sources],
    };
  };
  const page = { label: country ? words.all(countries[country]!) : words.page.title, href: `${RETURN_PAGE}${country ? `?pais=${country}` : ''}` };
  const small = `${words.free} ${words.read(longDay(RETURN_READ, locale))}`;
  const offer = (but?: ReturnTopic) => NEXT.filter((one) => one !== but && (THERE.some((id) => RETURN_STEPS[id].topic === one) || (country && stepsIn(country).some((id) => RETURN_STEPS[id].topic === one)))).map((one) => words.ask[one]!);

  // What they left in the United States is the same for every country: nobody is asked for theirs first.
  const left = THERE.filter((id) => RETURN_STEPS[id].topic === topic);
  if (!country && left.length) return { ...NOTHING, facts: left.map(block), factsFirst: true, small, links: [page], chips: offer(topic) };
  if (!country) return { ...NOTHING, lines: [waits ? words.waits : words.welcome, words.askCountry], chips: RETURN_COUNTRIES.map((one) => countries[one]!) };

  const found = topic ? stepsIn(country).filter((id) => isAbout(id, topic)) : stepsIn(country, 'today');
  if (found.length) return { ...NOTHING, lines: topic ? [] : [waits ? words.waits : words.welcome, words.care], facts: found.map(block), factsFirst: true, small, links: [page], chips: offer(topic) };
  // Nothing was found, or not about this. The way to their papers and to work today is there for every country.
  const none = RETURN_FOUND[country] === 'steps' ? words.notThis(countries[country]!) : words[RETURN_FOUND[country] === 'none' ? 'none' : 'unread'](countries[country]!);
  return { ...NOTHING, lines: [...(topic ? [] : [waits ? words.waits : words.welcome]), none], links: [{ ...guideLink('papers_id', locale, country), label: words.page.papers }, { label: words.page.work, href: '/hoy' }, page], chips: offer(topic) };
}
