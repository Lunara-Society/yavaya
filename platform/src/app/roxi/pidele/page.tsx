import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { batchWords } from '@/i18n/batch';
import { cutsWords } from '@/i18n/cuts';
import { studyWords } from '@/i18n/study';
import { papersWords } from '@/i18n/papers';
import { posterWords } from '@/i18n/poster';
import { getTranslator } from '@/i18n/server';
import { writingWords } from '@/i18n/writing';
import { db } from '@/server/db/client';
import { plain } from '@/server/domains/roxi/guides/listen';
import { GROUPS, type Lesson } from '@/server/domains/roxi/school/lesson';
import { IS_IT_THIS } from '@/server/domains/roxi/school/nearest';
import { whatSheWasTaught } from '@/server/domains/roxi/school/store';
import { AppShell } from '@/ui/components/app-shell';
import { BATCH_PAGE } from '@/ui/batch/link';
import { CUTS_PAGE } from '@/ui/cuts/link';
import { STUDY_PAGE } from '@/ui/study/link';
import { PAPERS_PAGE } from '@/ui/papers/link';
import { POSTER_PAGE } from '@/ui/poster/link';
import { shellContext } from '@/ui/shell-context';
import './pidele.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { page } = writingWords(locale).lesson;
  return { title: page.title, description: page.lead, alternates: await publicAlternates('/roxi/pidele') };
}
export const dynamic = 'force-dynamic';

/** As many of each kind as somebody looks over at a glance. The rest is one touch away. */
const AT_A_GLANCE = 6;
/** Past this many, a kind has pages of its own: nobody waits for three thousand names to choose one. */
const OPENED = 34;
const PAGE = 60;
/** By their words and by what they mean, as many of each: past these, they are hardly about it. */
const FOUND = 20;
type Search = { grupo?: string; busca?: string; p?: string };
const Plates = ({ lessons }: { lessons: readonly Lesson[] }) => <ul lang="es">{lessons.map(({ slug, title }) => <li key={slug}><a href={`/roxi/chat#di=${encodeURIComponent(title)}`}>{title}</a></li>)}</ul>;

/** What Roxi was taught to write with somebody (docs/roxi/SCHOOL.md). Nobody asks for what they do not know that there is. Each one opens the conversation already asking for it, after the "#": no server sees it. */
export default async function AskHerPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { t, locale, language, theme, member } = await shellContext();
  const { page, groups } = writingWords(locale).lesson;
  const { lessons, find, means } = await whatSheWasTaught(db());
  const { grupo, busca: typed = '', p } = await searchParams;
  const busca = typed.trim().slice(0, 80);
  const chosen = GROUPS.find((one) => one === grupo);
  const words = plain(busca).split(/\s+/).filter(Boolean);
  const some = busca
    ? [...new Set([...lessons.filter(({ title }) => { const said = plain(title); return words.every((word) => said.includes(word)); }), ...find(busca, FOUND).map((hit) => hit.lesson), ...means(busca, FOUND).filter(({ score }) => score >= IS_IT_THIS).map((hit) => hit.lesson)])]
    : chosen ? lessons.filter((lesson) => lesson.group === chosen) : null;
  const last = Math.max(1, Math.ceil((some?.length ?? 0) / PAGE));
  const turn = Math.min(last, Math.max(1, Math.trunc(Number(p)) || 1));
  const goes = (to: number) => `/roxi/pidele?${new URLSearchParams({ ...(busca ? { busca } : { grupo: chosen! }), p: String(to) })}`;
  const picture = posterWords(locale).page;
  const papers = papersWords(locale).page;
  const cuts = cutsWords(locale);
  const batch = batchWords(locale);
  const study = studyWords(locale);
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <section className="rx-hero">
        <h1 className="rx-title">{page.title}</h1>
        <p className="rx-lead">{page.lead}</p>
      </section>
      {lessons.length > PAGE ? (
        <form className="pd-search" role="search" action="/roxi/pidele">
          <label><span>{page.search}</span><input type="search" name="busca" defaultValue={busca} maxLength={80} /></label>
          <button type="submit" className="rx-cta">{page.find}</button>
        </form>
      ) : null}
      {some ? (
        <div className="pd">
          <section aria-labelledby="pd-some">
            <h2 id="pd-some">{busca ? `«${busca}»` : groups[chosen!]}</h2>
            {some.length ? <Plates lessons={some.slice((turn - 1) * PAGE, turn * PAGE)} /> : <p role="status">{page.none}</p>}
            <p className="pd-turn">
              {turn > 1 ? <a href={goes(turn - 1)}>{page.before}</a> : null}
              {turn < last ? <a href={goes(turn + 1)}>{page.after}</a> : null}
              <a href="/roxi/pidele">{page.all}</a>
            </p>
          </section>
        </div>
      ) : (
      <>
      <a className="pd-picture" href={PAPERS_PAGE}><b>{papers.h1}</b><span>{papers.lead}</span></a>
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
            {ours.length > AT_A_GLANCE + OPENED ? <p className="pd-turn"><a href={`/roxi/pidele?grupo=${group}`}>{page.more(ours.length - AT_A_GLANCE)}</a></p> : ours.length > AT_A_GLANCE ? <details><summary>{page.more(ours.length - AT_A_GLANCE)}</summary><Plates lessons={ours.slice(AT_A_GLANCE)} /></details> : null}
          </section>
        ))}
      </div>
      </>
      )}
      <p className="pd-other">{page.other} <a className="rx-cta" href="/roxi/chat">{page.talk}</a></p>
    </AppShell>
  );
}
