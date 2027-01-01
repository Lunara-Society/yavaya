import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { getTranslator } from '@/i18n/server';
import { shieldWords } from '@/i18n/shield';
import { writingWords } from '@/i18n/writing';
import { serverEnv } from '@/config/env';
import { db } from '@/server/db/client';
import { SCAM_SOURCES } from '@/server/domains/roxi/guides/facts';
import { around, KINDS, type Kind } from '@/server/domains/roxi/shield';
import { SHIELD_PAGE } from '@/server/domains/roxi/writing/reply-scam';
import type { Sign } from '@/server/domains/roxi/writing/scam';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { Icon, Shield } from './drawings';
import './escudo.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const words = shieldWords(locale);
  return { title: words.title, description: words.description, alternates: await publicAlternates(SHIELD_PAGE) };
}

/** As much as /roxi/compartir takes. */
const LONGEST = 1_200;
const host = (url: string): string => new URL(url).hostname.replace('www.', '');

/**
 * "El escudo de todos" (docs/roxi/SHIELD.md): where to bring a strange message, what goes around this week, and ten traps with
 * what gives each away. The box works without JavaScript: it goes the way of what is shared from another app.
 */
export default async function ShieldPage() {
  const { t, locale, language, theme, member } = await shellContext();
  const words = shieldWords(locale);
  const { scam } = writingWords(locale);
  const golden = await around(db());
  const step = (kind: Kind): string => (kind in scam.steps ? scam.steps[kind as keyof typeof scam.steps] : scam.steps.general);
  const card = (kind: Kind) => {
    const { name, message } = words.kinds[kind];
    const signs = [...new Set(message.flatMap((part): Sign[] => (typeof part === 'string' ? [] : [part[1]])))];
    return (
      <li key={kind} id={kind} className="es-card">
        <h3><Icon kind={kind} />{name}</h3>
        {golden.includes(kind) ? <p className="es-now">{words.goes}</p> : null}
        <figure>
          <blockquote>{message.map((part, i) => (typeof part === 'string' ? part : <span key={i}><mark>{part[0]}</mark><sup>{signs.indexOf(part[1]) + 1}</sup></span>))}</blockquote>
          <figcaption>{words.example}</figcaption>
        </figure>
        <h4>{words.why}</h4>
        <ol>{signs.map((sign) => <li key={sign}>{scam.sign[sign]}</li>)}</ol>
        <h4>{words.what}</h4>
        <p>{step(kind)}</p>
      </li>
    );
  };

  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="es">
        <header className="es-hero">
          <div>
            <h1>{words.title}</h1>
            <p>{words.lead}</p>
            <form action="/roxi/compartir" method="post" className="es-box">
              <label htmlFor="es-text">{words.paste}</label>
              <textarea id="es-text" name="text" rows={4} maxLength={LONGEST} required placeholder={words.placeholder} />
              <button type="submit">{words.send}</button>
              <small>{words.free}</small>
            </form>
          </div>
          <Shield kinds={KINDS} golden={golden} label={words.drawn} name={(kind) => words.kinds[kind].name} />
        </header>

        <section className="es-around">
          <h2>{words.around}</h2>
          {golden.length ? <ul>{golden.map((kind) => <li key={kind}><a href={`#${kind}`}><Icon kind={kind} />{words.kinds[kind].name}</a></li>)}</ul> : <p>{words.quiet}</p>}
        </section>

        <section>
          <h2>{words.looks}</h2>
          <p className="es-lead">{words.looksLead}</p>
          <ul className="es-cards">{KINDS.map(card)}</ul>
        </section>

        <section className="es-care">
          <div><h2>{words.how}</h2><p>{words.howText}</p></div>
          <div><h2>{words.never}</h2><p>{words.neverText}</p></div>
          <p><a className="es-tell" href={`https://wa.me/?text=${encodeURIComponent(`${words.tellText} ${serverEnv().APP_URL}${SHIELD_PAGE}`)}`} target="_blank" rel="noopener">{words.tell}</a></p>
          <details><summary>{words.sources}</summary><ul>{SCAM_SOURCES.map((source) => <li key={source}><a href={source} rel="noopener nofollow">{host(source)}</a></li>)}</ul></details>
        </section>
      </article>
    </AppShell>
  );
}
