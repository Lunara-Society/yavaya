import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { getTranslator } from '@/i18n/server';
import { guidesContent } from '@/i18n/guides';
import { letterWords } from '@/i18n/letters';
import { writingWords } from '@/i18n/writing';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { Resume } from '@/ui/roxi/guide-place';
import { findGuides, GUIDE_GROUPS, GUIDE_IDS, guidesOf, HEARD, HINT, type GuideId } from '@/server/domains/roxi/guides/library';
import { LETTER_KINDS, letterPath, type LetterKind } from '@/server/domains/roxi/letters/kinds';
import { SUMS, type SumKind } from '@/server/domains/roxi/guides/sum-kinds';
import { GroupMark, GuideLink } from './parts';
import './guias.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { ui } = guidesContent(locale);
  return { title: ui.title, description: ui.lead, alternates: await publicAlternates('/roxi/guias') };
}
export const dynamic = 'force-dynamic';

const CLOSE = 0.6;
/** The papers asked for most; the rest are one press away. */
const FIRST_LETTERS: readonly LetterKind[] = ['receipt', 'debt_deal', 'quote', 'resignation', 'authorise'];
/** Where each calculator lives. "How many days left" needs no guide: it is one of Roxi's only. */
const HOME_OF: Partial<Record<SumKind, GuideId>> = { year_end_pay: 'year_end_pay', leaving_job: 'leaving_job', saving: 'savings_goal', loan: 'loan_cost', price: 'pricing', split: 'split_bill', cheaper: 'unit_price', power: 'power_bill' };

/**
 * Roxi's shelf, open to everybody and without her: say what you need, or look
 * along the shelves. The search only reads words (library.ts), so when it is
 * not sure it says so, and the whole shelf is always underneath.
 */
export default async function GuidesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { t, locale, language, theme, member } = await shellContext();
  const words = guidesContent(locale);
  const { ui } = words;
  const letters = letterWords(locale);
  const titles = Object.fromEntries(GUIDE_IDS.map((id) => [id, words.guides[id].title]));
  const { q } = await searchParams;
  const said = typeof q === 'string' ? q.trim().slice(0, 300) : '';
  const found = said ? findGuides(said, 3, HINT) : [];
  const best = found[0]?.score ?? 0;
  const sure = best >= HEARD;
  // Next to a clear answer, a faint one only confuses.
  const hits = found.filter(({ score }) => score >= best * CLOSE);

  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <section className="gg-hero">
        <div className="gg-words">
          <p className="rx-eyebrow">{ui.title}</p>
          <h1 className="rx-title">{ui.heading}</h1>
          <p className="rx-lead">{ui.lead}</p>
        </div>
        <picture>
          <source media="(max-width: 819px)" srcSet="/roxi/roxi-face-434.webp" />
          <img src="/roxi/roxi-portrait-720.webp" alt="" width={720} height={800} decoding="async" />
        </picture>
        <form className="gg-search" action="/roxi/guias" role="search">
          <input type="search" name="q" defaultValue={said} placeholder={ui.placeholder} aria-label={ui.heading} maxLength={300} enterKeyHint="search" />
          <button type="submit" className="rx-cta">{ui.search}</button>
        </form>
      </section>

      {said ? (
        <section className="gg-found" aria-live="polite">
          <h2>{hits.length === 0 ? ui.none : sure ? ui.found : ui.maybe}</h2>
          {hits.length ? <div className="gg-grid">{hits.map(({ id }) => <GuideLink key={id} id={id} locale={locale} />)}</div> : null}
          <p className="gd-back"><a href={`/roxi/chat#${new URLSearchParams({ di: said }).toString()}`}>{writingWords(locale).ui.title} →</a></p>
        </section>
      ) : null}

      <Resume title={ui.resume} titles={titles} progress={ui.progress('{done}', '{of}')} />

      <section className="gg-sums">
        <h2>{ui.sums}</h2>
        <p>{ui.sumsLead}</p>
        <ul>
          {SUMS.filter((kind) => HOME_OF[kind]).map((kind) => (
            <li key={kind}>
              <a href={`/roxi/guias/${HOME_OF[kind]}#calcular`}>
                <b>{words.sums[kind].title}</b>
                <span>{words.sums[kind].line}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="gg-writes">
        <h2>{ui.writes}</h2>
        <p>{ui.writesLead}</p>
        <div className="gg-nav">
          {FIRST_LETTERS.map((kind) => <a key={kind} href={letterPath(kind)}>{letters.kinds[kind].title}</a>)}
          <a href="/roxi/cartas">{ui.writesAll} <small>({LETTER_KINDS.length})</small></a>
        </div>
      </section>

      <h2 className="gg-all">{ui.all} <small>{ui.count(GUIDE_IDS.length)}</small></h2>
      <nav className="gg-nav" aria-label={ui.all}>
        {GUIDE_GROUPS.map((group) => <a key={group} href={`#${group}`}>{words.groups[group]}</a>)}
      </nav>
      {GUIDE_GROUPS.map((group) => (
        <section key={group} id={group} className="gg-shelf">
          <h3><GroupMark group={group} /> {words.groups[group]}</h3>
          <div className="gg-grid">{guidesOf(group).map((id) => <GuideLink key={id} id={id} locale={locale} />)}</div>
        </section>
      ))}
    </AppShell>
  );
}
