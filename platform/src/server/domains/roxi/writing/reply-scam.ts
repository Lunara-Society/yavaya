import { guidesContent } from '@/i18n/guides';
import { writingWords } from '@/i18n/writing';
import { EMERGENCY, SCAM_SOURCES } from '../guides/facts';
import type { FactBlock } from '../guides/answer';
import { NOTHING, type Reply, type Who } from './reply-known';
import type { Crowd } from '../shield';
import type { Checked, Sign } from './scam';
import type { Say } from './talk';

/**
 * What she says of a message that somebody was sent: what it has in common with a fraud, why each thing is a sign, and what
 * to do. Where she is not sure she asks what it wants of them, because a trick that nobody has seen yet still ends in money, a
 * code or their details. She never says that it is safe.
 */
const HOME = 'https://yavaya.lat/roxi/chat';
export const SHIELD_PAGE = '/roxi/escudo';
const STEPS: readonly Sign[] = ['code', 'secret', 'new_number', 'threat', 'problem', 'prize', 'parcel', 'loan', 'job', 'unseen'];
const MOST_STEPS = 3;

/** What others said of it counts as a sign: a code is enough by itself, as in scam.ts; money is a reason to look twice. */
function raised(level: Checked['level'], crowd: Crowd | undefined): Checked['level'] {
  if (level === 'yours' || !crowd?.asks) return level;
  return crowd.asks === 'code' ? 'stop' : level === 'none' ? 'careful' : level;
}

export function answerScam(say: Extract<Say, { do: 'scam' | 'ask_scam' }> & { country?: string }, { locale, place, crowd }: Who): Reply {
  const { scam } = writingWords(locale);
  const { guides, emergency } = guidesContent(locale);
  const guide = { label: guides.scam_check.title, href: '/roxi/guias/scam_check' };
  const shield = { label: scam.shield, href: SHIELD_PAGE };
  if (say.do === 'ask_scam') return { ...NOTHING, lines: [scam.ask], links: [shield] };
  const { checked: { level: seen, signs, site }, told, alarm } = say;
  const level = raised(seen, crowd);
  const tell = { label: scam.tell, href: `https://wa.me/?text=${encodeURIComponent(`${scam.warn} ${HOME}`)}` };
  if (told) return { ...NOTHING, lines: [...scam.then[told]], links: told === 'nothing' ? [guide] : [guide, tell], chips: told === 'nothing' ? [] : [scam.paid] };

  const steps = STEPS.filter((sign) => signs.includes(sign)).slice(0, MOST_STEPS).map((sign) => scam.steps[sign as keyof typeof scam.steps]);
  // Their usual number is the general advice already.
  const all = signs.includes('new_number') || level === 'yours' ? steps : [...steps, scam.steps.general];
  const facts: FactBlock[] = level === 'yours' ? [] : [
    ...(signs.length || site ? [{ title: scam.title, lines: [...signs.map((sign) => scam.sign[sign]), ...(site ? [scam.site(site)] : [])], sources: [] }] : []),
    { title: scam.doTitle, lines: all, sources: SCAM_SOURCES },
  ];
  const police = alarm && say.country ? EMERGENCY[say.country] : undefined;
  const asks = level === 'careful' || level === 'none';
  return {
    ...NOTHING, big: true,
    ...(level === 'none' ? {} : { tone: level === 'stop' ? 'stop' as const : 'care' as const }),
    // Where only the others warn of it, she does not say that she saw a sign.
    lines: [...(level === 'careful' && seen === 'none' ? scam.says.careful.slice(0, 1) : scam.says[level]), ...(crowd ? [`${scam.crowd[crowd.people]}${crowd.asks ? ` ${scam.crowd[crowd.asks]}` : ''}`] : []), ...(alarm ? [scam.alarm] : [])],
    ...(police ? { phones: [{ label: emergency.police, number: police.police }] } : {}),
    facts, factsFirst: true,
    ...(asks ? { asks: scam.question } : {}),
    links: level === 'none' ? [guide] : place === 'web' ? [tell, guide] : [guide],
    chips: asks ? [scam.told.money, scam.told.code, scam.told.nothing] : level === 'stop' ? [scam.paid] : [],
  };
}
