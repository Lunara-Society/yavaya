import type { Locale } from '@/i18n/config';
import type { Paper, PaperCountry, PriceKey } from '@/server/domains/roxi/guides/facts';
import type { GuideGroup, GuideId } from '@/server/domains/roxi/guides/library';
import { guidesEn } from './en';
import { guidesEs } from './es';
import type { SumWords } from './sums';

/** One guide, as a person reads it. `say`: how to tell it to Roxi. */
export type GuideWords = { title: string; line: string; say: string; steps: readonly string[] };
type Listed = { title: string; steps: readonly string[] };

export type GuidesContent = SumWords & {
  ui: SumWords['ui'] &
    Record<'title' | 'heading' | 'lead' | 'placeholder' | 'search' | 'found' | 'maybe' | 'none' | 'all' | 'steps' | 'say' | 'openPage' | 'back' | 'related' | 'sources' | 'sums' | 'sumsLead' | 'notConfirmed' | 'theLaw' | 'growing' | 'keepsPlace' | 'finished' | 'again' | 'resume' | 'remind' | 'remindWhen' | 'remindRoxi' | 'remindCalendar' | 'writes' | 'writesLead' | 'writesAll', string> & {
      progress: (done: number | string, of: number | string) => string;
      count: (n: number) => string;
      checked: (date: string) => string;
      lawDays: (n: number, working: boolean) => string;
    };
  groups: Record<GuideGroup, string>;
  prices: Record<PriceKey, string>;
  papers: Record<PaperCountry, Record<Paper, string>>;
  border: Record<'title' | 'ca4' | 'ca4Honduras' | 'minors' | 'niMinors' | 'costaRica' | 'panama' | 'work', string> & { costaRicaCost: (visa: string, appointment: string) => string };
  storm: Record<'now' | 'bag' | 'after', Listed>;
  scam: { title: string; signs: readonly string[]; doneTitle: string; done: readonly string[] };
  emergency: Record<'ambulance' | 'police' | 'fire' | 'tell', string>;
  guides: Record<GuideId, GuideWords>;
};

const GUIDES: Record<Locale, GuidesContent> = { es: guidesEs, en: guidesEn };
/** Roxi's guides in a language. Spanish is the fallback, never English. */
export const guidesContent = (locale: Locale): GuidesContent => GUIDES[locale] ?? guidesEs;
