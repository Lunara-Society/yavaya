import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { returnWords } from '@/i18n/returning';
import { guidesContent } from '@/i18n/guides';
import { getTranslator } from '@/i18n/server';
import { serverEnv } from '@/config/env';
import { db } from '@/server/db/client';
import { isPayCountry } from '@/server/domains/roxi/guides/pay';
import { RETURN_COUNTRIES, RETURN_FOUND, RETURN_READ, RETURN_STEPS, stepsIn, stillNews, type ReturnId } from '@/server/domains/roxi/guides/returning';
import { longDay } from '@/server/domains/roxi/guides/sum-answer';
import { memberPlace } from '@/server/domains/roxi/world';
import { RETURN_PAGE } from '@/server/domains/roxi/writing/reply-returning';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { StepBody, Steps, type Shown } from './steps';
import { LIGHTS, Street } from './street';
import './volvi.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { page } = returnWords(locale);
  return { title: page.title, description: page.description, alternates: await publicAlternates(RETURN_PAGE) };
}

/** Digits to call. Matches the "-" of "2411-2412"; rejects digits. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CD */
const NOT_A_DIGIT = /\D/g;
const host = (url: string): string => new URL(url).hostname.replace('www.', '');
const STEPS = 'pasos';

/** The first day, week and month of whoever was deported or came back, and what they left there (docs/roxi/RETURN.md). Nobody is asked why, and nothing of it is kept here. */
export default async function ReturnPage({ searchParams }: { searchParams: Promise<{ pais?: string }> }) {
  const { t, locale, language, theme, member, userId } = await shellContext();
  const words = returnWords(locale);
  const { page } = words;
  const names = guidesContent(locale).countries;
  const [{ pais }, home] = await Promise.all([searchParams, userId ? memberPlace(db(), userId) : null]);
  const country = [pais, home?.code.split('.')[1]].find((one) => isPayCountry(one));
  const now = new Date();
  const shown = (id: ReturnId): Shown => {
    const { when, phones, whatsapp, web, sources } = RETURN_STEPS[id];
    const { name, what, know } = words.steps[id];
    return {
      id, when, name, what, ...(know && stillNews(RETURN_STEPS[id], now) ? { know } : {}), ...(web ? { web } : {}),
      phones: [...(phones ?? []).map((phone) => ({ label: `${page.call} ${phone}`, href: `tel:${phone.replace(NOT_A_DIGIT, '')}` })), ...(whatsapp ? [{ label: `WhatsApp ${whatsapp.number}`, href: whatsapp.link }] : [])],
      sources: sources.map((href) => ({ href, host: host(href) })),
    };
  };
  const steps = country ? stepsIn(country).map(shown).filter(({ when }) => when !== 'there') : [];
  const there = country ? stepsIn(country, 'there').map(shown) : [];
  const name = country ? names[country]! : '';
  const small = { web: page.web, sources: page.sources, changed: page.changed };
  const tell = `https://wa.me/?text=${encodeURIComponent(`${page.here(name)} ${serverEnv().APP_URL}${RETURN_PAGE}?pais=${country}`)}`;

  const care = <aside className="vp-care"><h2>{page.careTitle}</h2><p>{words.care} {words.careMore}</p></aside>;

  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="vp">
        <header><h1>{page.title}</h1><p>{page.lead}</p></header>
        <nav aria-labelledby="vp-country"><h2 id="vp-country">{page.country}</h2><p className="vp-countries">{RETURN_COUNTRIES.map((one) => <a key={one} href={`${RETURN_PAGE}?pais=${one}#${STEPS}`} aria-current={one === country ? 'page' : undefined}>{names[one]}</a>)}</p></nav>
        {country ? (
          <div id={STEPS} className="vp-body">
            {steps.length ? (
              <Steps country={country} steps={steps} words={{ ...small, when: words.when, done: page.done, drawn: page.drawn, lights: page.lights, finished: page.finished, kept: page.kept, counts: Array.from({ length: steps.length + 1 }, (_, done) => page.count(done, steps.length)) }}>{care}</Steps>
            ) : (
              <>
                <div className="vp-scene"><Street lit={0} label={page.drawn} /></div>
                {care}
                <section className="vp-none">
                  <p>{words[RETURN_FOUND[country] === 'none' ? 'none' : 'unread'](name)}</p>
                  <p className="vp-do"><a className="is-main" href={`/roxi/guias/papers_id?pais=${country}`}>{page.papers}</a><a href="/hoy">{page.work}</a></p>
                </section>
              </>
            )}
            <section className="vp-there" aria-labelledby="vp-there"><h2 id="vp-there">{words.when.there}</h2><ul>{there.map((step) => <li key={step.id} id={step.id}><h3>{step.name}</h3><StepBody step={step} words={small} /></li>)}</ul></section>
          </div>
        ) : <div className="vp-scene"><Street lit={LIGHTS} label={page.drawn} /></div>}
        <footer>
          <h2>{page.freeTitle}</h2>
          <p>{words.free}</p>
          <p className="vp-do">{country ? <a className="is-main" href={tell} target="_blank" rel="noopener">{page.tell}</a> : null}<a href="/roxi/chat">{page.talk}</a></p>
          <p className="vp-small">{words.read(longDay(RETURN_READ, locale))}</p>
        </footer>
      </article>
    </AppShell>
  );
}
