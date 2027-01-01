import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslator } from '@/i18n/server';
import { letterWords } from '@/i18n/letters';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { Paper } from '@/ui/roxi/letter/by-language';
import { db } from '@/server/db/client';
import { GUIDE_IDS, guide } from '@/server/domains/roxi/guides/library';
import { letterAt, letterPath } from '@/server/domains/roxi/letters/kinds';
import { memberPlace } from '@/server/domains/roxi/world';
import { GuideLink } from '../../guias/parts';
import '../../guias/guias.css';
import '../cartas.css';

type Params = { params: Promise<{ carta: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const kind = letterAt((await params).carta);
  if (!kind) return {};
  const { locale } = await getTranslator();
  const { title, line } = letterWords(locale).kinds[kind];
  return { title, description: line, alternates: await publicAlternates(letterPath(kind)) };
}
export const dynamic = 'force-dynamic';

/** One paper: what is missing on one side, the paper on the other. */
export default async function LetterPage({ params }: Params) {
  const kind = letterAt((await params).carta);
  if (!kind) notFound();
  const { t, locale, language, theme, member, userId } = await shellContext();
  const { ui, kinds } = letterWords(locale);
  const country = userId ? (await memberPlace(db(), userId))?.code.split('.')[1] : undefined;
  const guides = GUIDE_IDS.filter((id) => guide(id).letter === kind);
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <header className="gd-head">
        <p className="rx-eyebrow"><a href="/roxi/cartas">{ui.title}</a></p>
        <h1 className="rx-title">{kinds[kind].title}</h1>
        <p className="rx-lead">{kinds[kind].line}</p>
      </header>
      <Paper kind={kind} locale={locale} country={country} />
      <section className="gg-shelf">
        {guides.length ? <><h3>{ui.more}</h3><div className="gg-grid">{guides.map((id) => <GuideLink key={id} id={id} locale={locale} />)}</div></> : null}
        <p className="gd-back"><a href="/roxi/cartas">{ui.back}</a></p>
      </section>
    </AppShell>
  );
}
