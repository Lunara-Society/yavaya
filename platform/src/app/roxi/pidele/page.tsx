import type { Metadata } from 'next';
import { batchWords } from '@/i18n/batch';
import { cutsWords } from '@/i18n/cuts';
import { studyWords } from '@/i18n/study';
import { posterWords } from '@/i18n/poster';
import { getTranslator } from '@/i18n/server';
import { writingWords } from '@/i18n/writing';
import { db } from '@/server/db/client';
import { GROUPS, type Lesson } from '@/server/domains/roxi/school/lesson';
import { whatSheWasTaught } from '@/server/domains/roxi/school/store';
import { AppShell } from '@/ui/components/app-shell';
import { BATCH_PAGE } from '@/ui/batch/link';
import { CUTS_PAGE } from '@/ui/cuts/link';
import { STUDY_PAGE } from '@/ui/study/link';
import { POSTER_PAGE } from '@/ui/poster/link';
import { shellContext } from '@/ui/shell-context';
import './pidele.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { page } = writingWords(locale).lesson;
  return { title: page.title, description: page.lead, alternates: { canonical: '/roxi/pidele' } };
}
export const dynamic = 'force-dynamic';

/** As many of each kind as somebody looks over at a glance. The rest is one touch away. */
const AT_A_GLANCE = 6;
const Plates = ({ lessons }: { lessons: readonly Lesson[] }) => <ul lang="es">{lessons.map(({ slug, title }) => <li key={slug}><a href={`/roxi/chat#di=${encodeURIComponent(title)}`}>{title}</a></li>)}</ul>;

/** What Roxi was taught to write with somebody (docs/roxi/SCHOOL.md). Nobody asks for what they do not know that there is. Each one opens the conversation already asking for it, after the "#": no server sees it. */
export default async function AskHerPage() {
  const { t, locale, language, theme, member } = await shellContext();
  const { page, groups } = writingWords(locale).lesson;
  const { lessons } = await whatSheWasTaught(db());
  const picture = posterWords(locale).page;
  const cuts = cutsWords(locale);
  const batch = batchWords(locale);
  const study = studyWords(locale);
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <section className="rx-hero">
        <h1 className="rx-title">{page.title}</h1>
        <p className="rx-lead">{page.lead}</p>
      </section>
      <a className="pd-picture" href={POSTER_PAGE}><b>{picture.h1}</b><span>{picture.description}</span></a>
      <div className="pd-tools">
        <a className="pd-picture" href={BATCH_PAGE}><b>{batch.page.h1}</b><span>{batch.door}</span></a>
        <a className="pd-picture" href={CUTS_PAGE}><b>{cuts.page.h1}</b><span>{cuts.door}</span></a>
        <a className="pd-picture" href={STUDY_PAGE}><b>{study.h1}</b><span>{study.door}</span></a>
      </div>
      <div className="pd">
        {GROUPS.map((group) => ({ group, ours: lessons.filter((lesson) => lesson.group === group) })).filter(({ ours }) => ours.length).map(({ group, ours }) => (
          <section key={group} aria-labelledby={`pd-${group}`}>
            <h2 id={`pd-${group}`}>{groups[group]}</h2>
            <Plates lessons={ours.slice(0, AT_A_GLANCE)} />
            {ours.length > AT_A_GLANCE ? <details><summary>{page.more(ours.length - AT_A_GLANCE)}</summary><Plates lessons={ours.slice(AT_A_GLANCE)} /></details> : null}
          </section>
        ))}
      </div>
      <p className="pd-other">{page.other} <a className="rx-cta" href="/roxi/chat">{page.talk}</a></p>
    </AppShell>
  );
}
