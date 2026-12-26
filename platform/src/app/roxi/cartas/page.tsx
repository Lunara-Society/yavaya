import type { Metadata } from 'next';
import { getTranslator } from '@/i18n/server';
import { workflowWords } from '@/i18n/workflows';
import { letterWords } from '@/i18n/letters';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { Small } from '@/ui/roxi/letter/by-language';
import { LETTER_KINDS, letterPath } from '@/server/domains/roxi/letters/kinds';
import '../guias/guias.css';
import './cartas.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { ui } = letterWords(locale);
  return { title: ui.title, description: ui.lead, alternates: { canonical: '/roxi/cartas' } };
}
export const dynamic = 'force-dynamic';

/** The papers that Roxi writes, lying on the table (docs/roxi/LETTERS.md). For everybody, with or without an account. */
export default async function LettersPage() {
  const { t, locale, language, theme, member } = await shellContext();
  const { ui, kinds } = letterWords(locale);
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <header className="gd-head">
        <p className="rx-eyebrow">{ui.title}</p>
        <h1 className="rx-title">{ui.heading}</h1>
        <p className="rx-lead">{ui.lead}</p>
      </header>
      <p><a className="rx-door-btn" href="/roxi/taller#document">{workflowWords(locale).document}</a></p>
      <ul className="lt-table">
        {LETTER_KINDS.map((kind) => (
          <li key={kind}>
            <a href={letterPath(kind)}>
              <Small kind={kind} locale={locale} />
              <b>{kinds[kind].title}</b>
              <span>{kinds[kind].line}</span>
            </a>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}
