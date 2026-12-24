import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslator } from '@/i18n/server';
import { guidesContent } from '@/i18n/guides';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { Calculator } from '@/ui/roxi/calculator';
import { db } from '@/server/db/client';
import { memberPlace } from '@/server/domains/roxi/world';
import { factsOf } from '@/server/domains/roxi/guides/answer';
import { CONSUMER_LINES, EMERGENCY, PAPER_COUNTRIES } from '@/server/domains/roxi/guides/facts';
import { guide, guidesOf, isGuide, type Guide } from '@/server/domains/roxi/guides/library';
import { PAY_COUNTRIES } from '@/server/domains/roxi/guides/pay';
import { Facts, GroupMark, GuideLink } from '../parts';
import '../guias.css';

type Params = { params: Promise<{ guide: string }>; searchParams: Promise<{ pais?: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { guide: id } = await params;
  if (!isGuide(id)) return {};
  const { locale } = await getTranslator();
  const { title, line } = guidesContent(locale).guides[id];
  return { title, description: line, alternates: { canonical: `/roxi/guias/${id}` } };
}
export const dynamic = 'force-dynamic';

/** The countries a guide knows something about. None, when what it says holds everywhere. */
function countriesOf({ facts }: Guide): readonly string[] {
  if (facts === 'id' || facts === 'birth' || facts === 'passport' || facts === 'record') return PAPER_COUNTRIES;
  if (facts === 'pay') return PAY_COUNTRIES;
  if (facts === 'consumer') return Object.keys(CONSUMER_LINES);
  if (facts === 'emergency') return Object.keys(EMERGENCY);
  if (facts === 'border' || facts === 'child_travel') return PAPER_COUNTRIES;
  return [];
}
const RELATED = 3;

/** One guide: the sum if it has one, what to do, and what is true in the reader's country. */
export default async function GuidePage({ params, searchParams }: Params) {
  const { guide: id } = await params;
  if (!isGuide(id)) notFound();
  const { t, locale, language, theme, member, userId } = await shellContext();
  const words = guidesContent(locale);
  const { ui } = words;
  const entry = guide(id);
  const { title, line, say, steps } = words.guides[id];
  const countries = countriesOf(entry);
  const { pais } = await searchParams;
  const chosen = typeof pais === 'string' && countries.includes(pais) ? pais : undefined;
  // A member already said where they live. Nobody else's country is guessed.
  const lives = !chosen && userId && countries.length ? (await memberPlace(db(), userId))?.code.split('.')[1] : undefined;
  const country = chosen ?? (lives && countries.includes(lives) ? lives : undefined);
  const facts = factsOf(id, country, locale);
  const sum = id === 'vacation' ? undefined : entry.sum;
  // With a sum of wages the country is asked there, and the office that helps comes with the answer.
  const showFacts = !(sum && entry.facts === 'pay') && (countries.length > 0 || facts.length > 0);

  const about = showFacts ? (
    <section className="gd-facts" id="pais">
      {countries.length ? (
        <>
          <h2>{country ? words.countries[country] : ui.chooseCountry}</h2>
          <nav className="gg-nav" aria-label={ui.chooseCountry}>
            {countries.map((code) => <a key={code} href={`?pais=${code}#pais`} aria-current={code === country ? 'true' : undefined}>{words.countries[code]}</a>)}
          </nav>
        </>
      ) : null}
      <Facts blocks={facts} locale={locale} />
    </section>
  ) : null;

  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <header className="gd-head">
        <p className="rx-eyebrow"><a href={`/roxi/guias#${entry.group}`}><GroupMark group={entry.group} /> {words.groups[entry.group]}</a></p>
        <h1 className="rx-title">{title}</h1>
        <p className="rx-lead">{line}</p>
      </header>

      {sum ? <div id="calcular"><Calculator key={country ?? ''} kind={sum} locale={locale} country={country} title={words.sums[sum].title} /></div> : null}
      {/* The price or the number is what they came for; how to do it comes after. */}
      {about}

      <div className="gd-body">
        <section className="gd-steps">
          <h2>{ui.steps}</h2>
          <ol>{steps.map((step) => <li key={step}>{step}</li>)}</ol>
          {entry.open ? <p><a className="rx-cta" href={entry.open}>{ui.openPage}</a></p> : null}
        </section>
        <section className="gd-say">
          <h2>{ui.say}</h2>
          <blockquote>{say}</blockquote>
        </section>
      </div>

      <section className="gg-shelf">
        <h3>{ui.related}</h3>
        <div className="gg-grid">{guidesOf(entry.group).filter((other) => other !== id).slice(0, RELATED).map((other) => <GuideLink key={other} id={other} locale={locale} />)}</div>
        <p className="gd-back"><a href="/roxi/guias">{ui.back}</a></p>
      </section>
    </AppShell>
  );
}
