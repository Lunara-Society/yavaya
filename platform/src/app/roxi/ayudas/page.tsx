import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { aidWords } from '@/i18n/aid';
import { guidesContent } from '@/i18n/guides';
import { getTranslator } from '@/i18n/server';
import { serverEnv } from '@/config/env';
import { db } from '@/server/db/client';
import { AID_FOR, AID_READ, AIDS, aidsIn, isAidFor, isNews, type AidFor, type AidId } from '@/server/domains/roxi/guides/aid';
import { isPayCountry, PAY_COUNTRIES } from '@/server/domains/roxi/guides/pay';
import { longDay } from '@/server/domains/roxi/guides/sum-answer';
import { memberPlace } from '@/server/domains/roxi/world';
import { AID_PAGE, aidAmount, aidEach } from '@/server/domains/roxi/writing/reply-aid';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { Counter, Person } from './drawings';
import './ayudas.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { page } = aidWords(locale);
  return { title: page.title, description: page.description, alternates: await publicAlternates(AID_PAGE) };
}

/** Digits to call. Matches the "-" and the " " of "2422-2500" and "800 639 4264"; rejects digits. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CD */
const NOT_A_DIGIT = /\D/g;
const host = (url: string): string => new URL(url).hostname.replace('www.', '');
/** Where the page goes after pressing: straight to what they asked. */
const [WHO, ANSWER] = ['para', 'lista'];
type Search = { pais?: string; para?: string };

/** What a government gives to whoever asks for it (docs/roxi/AID.md). Nobody is asked how poor they are, and nothing of what they press is kept. */
export default async function AidPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { t, locale, language, theme, member, userId } = await shellContext();
  const words = aidWords(locale);
  const { page } = words;
  const names = guidesContent(locale).countries;
  const [{ pais, para }, home] = await Promise.all([searchParams, userId ? memberPlace(db(), userId) : null]);
  const country = [pais, home?.code.split('.')[1]].find((one) => isPayCountry(one));
  const who: AidFor | undefined = isAidFor(para) ? para : undefined;
  const here = country ? aidsIn(country) : [];
  const shown = country ? aidsIn(country, who) : [];
  const to = (one: string, whom?: AidFor) => `${AID_PAGE}?pais=${one}${whom ? `&para=${whom}` : ''}`;
  const site = serverEnv().APP_URL;
  const now = new Date();

  const slip = (id: AidId) => {
    const { name, what, take, where, know } = words.aids[id];
    const { door, phone, extension, whatsapp, web, sources } = AIDS[id];
    const amount = aidAmount(id, locale);
    const send = `https://wa.me/?text=${encodeURIComponent(`${page.sendText(name)} ${site}${to(country!)}#${id}`)}`;
    return (
      <li key={id} id={id} className="ay-slip">
        <header>
          <h3>{name}</h3>
          {amount ? <p className="ay-amount"><b>{amount}</b> <span>{aidEach(id, locale)}</span></p> : null}
          <p>{what}</p>
        </header>
        <div className="ay-stub">
          <dl>
            {take ? <div><dt>{page.take}</dt><dd>{take}</dd></div> : null}
            <div><dt>{page.where}</dt><dd>{[where, words.door[door]].filter(Boolean).join(' ')}</dd></div>
            {know && isNews(AIDS[id], now) ? <div><dt>{page.know}</dt><dd>{know}</dd></div> : null}
          </dl>
          <p className="ay-do">
            {phone ? <a className="is-main" href={`tel:${phone.replace(NOT_A_DIGIT, '')}`}>{page.call} {phone}</a> : null}
            {whatsapp ? <a href={whatsapp.link} rel="noopener">WhatsApp {whatsapp.number}</a> : null}
            {web ? <a className={phone ? undefined : 'is-main'} href={web} rel="noopener">{page.web}</a> : null}
            <a className="is-quiet" href={send} target="_blank" rel="noopener">{page.send}</a>
          </p>
          {extension ? <p className="ay-small">{words.extension(extension)}</p> : null}
          <details><summary>{page.sources}</summary><ul>{sources.map((source) => <li key={source}><a href={source} rel="noopener nofollow">{host(source)}</a></li>)}</ul></details>
        </div>
      </li>
    );
  };

  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="ay">
        <header className="ay-hero">
          <div><h1>{page.title}</h1><p>{page.lead}</p></div>
          <Counter turn={page.turn} number={country ? shown.length : null} label={country ? page.counted(shown.length, names[country]!) : page.title} />
        </header>
        <section>
          <h2>{country ? page.country : page.pick}</h2>
          <nav className="ay-countries" aria-label={page.country}>{PAY_COUNTRIES.map((one) => <a key={one} href={`${to(one, who)}#${who ? ANSWER : WHO}`} aria-current={one === country ? 'page' : undefined}>{names[one]}</a>)}</nav>
        </section>
        {country ? (
          <>
            <section id={WHO}>
              <h2>{page.who}</h2>
              <nav className="ay-who" aria-label={page.who}>
                {AID_FOR.map((one) => <a key={one} href={`${who === one ? to(country) : to(country, one)}#${ANSWER}`} aria-current={one === who ? 'page' : undefined}><Person who={one} />{words.who[one]}</a>)}
              </nav>
            </section>
            <section id={ANSWER} aria-live="polite">
              {shown.length ? <h2>{page.counted(shown.length, names[country]!)}</h2> : null}
              {shown.length ? <ul className="ay-slips">{shown.map(slip)}</ul> : (
                <div className="ay-none">
                  <p>{words.none(names[country]!)}</p>
                  <p className="ay-do"><a className="is-main" href="/community">{words.people}</a>{who === 'food' ? <a href="/hoy">{words.near}</a> : null}<a href={to(country)}>{words.all(names[country]!)}</a></p>
                </div>
              )}
              {who && here.length > shown.length && shown.length ? <p className="ay-do ay-rest"><a href={to(country)}>{words.all(names[country]!)}</a></p> : null}
            </section>
          </>
        ) : null}
        <section className="ay-care">
          <div><h2>{page.free}</h2><p>{page.freeText}</p></div>
          <div><h2>{page.decide}</h2><p>{page.decideText}</p></div>
          <p className="ay-do"><a href="/roxi/chat">{page.talk}</a></p>
          <p className="ay-small">{words.read(longDay(AID_READ, locale))}</p>
        </section>
      </article>
    </AppShell>
  );
}
