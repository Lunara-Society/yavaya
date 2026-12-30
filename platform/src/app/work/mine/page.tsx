import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { db } from '@/server/db/client';
import type { MessageKey } from '@/i18n';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { PostCard } from '@/ui/work/parts';
import { DeskButton } from '@/ui/work/DeskButton';
import { LocalTime } from '@/ui/work/MeetingTime';
import { workspace } from '@/server/domains/work/summary';
import { signInPath } from '@/server/auth/sign-in-path';
import { formatDate } from '@/ui/mercadito/format';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('work.desk.title'), robots: { index: false } };
}

export default async function WorkMinePage() {
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  if (!userId) redirect(await signInPath());
  const { posts, applications, saved, searches, suggestions, meetings, hasProfile, hasSkills } = await workspace(db(), userId, locale, t);
  const upcoming = meetings.filter(m => m.status !== 'cancelled' && m.startsAt > new Date());
  const savedSet = new Set(saved.map(p => p.id));
  const tabs = [
    ['matches', t('work.desk.chosen'), suggestions.length],
    ['applications', t('work.desk.track'), applications.length],
    ['saved', t('work.desk.saved'), saved.length],
    ['searches', t('work.desk.searches'), searches.length],
    ['posts', t('work.mine.posts'), posts.length],
  ] as const;
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="work" tone="work">
      <div className="wrap wk-desk">
        <Link href="/work">← {t('work.back')}</Link>
        <h1 className="h-md">{t('work.desk.title')}</h1>
        <nav className="wk-tabs" aria-label={t('work.desk.title')}>
          {tabs.map(([key, label, count]) => <Link key={key} href={'#'+key}>{label} <b>{count}</b></Link>)}
        </nav>
        {upcoming.length > 0 && <section className="wk-meeting">
          <h2 className="sc-h">{t('work.meet.title')}</h2>
          {upcoming.map(m => <p key={m.applicationId}>
            <Link href={'/work/posts/'+m.postId+'#meet-'+m.applicationId}>{m.title} · {t(('work.meet.'+m.status) as MessageKey)}</Link><br/>
            <LocalTime value={m.startsAt.toISOString()} locale={locale} />
          </p>)}
        </section>}
        <div className="wk-columns">
          <div>
            <section id="matches" className="wk-block">
              <h2 className="sc-h">{t(!hasProfile ? 'work.desk.plan' : suggestions.length ? 'work.desk.match' : 'work.desk.chosen')}</h2>
              {!suggestions.length && <p>{t(hasProfile ? 'work.desk.empty' : 'work.desk.need')}</p>}
              {hasProfile && !hasSkills && <p>{t('work.desk.addskills')}</p>}
              <div className="btn-row">
                <Link className="btn btn-gold" href="/work/profile">{t(hasProfile ? 'work.board.my_profile' : 'work.board.create_profile')}</Link>
                <Link className="btn btn-line" href="/work?place=all">{t('work.search.submit')}</Link>
              </div>
              {suggestions.map(p => <PostCard key={p.id} post={p} locale={locale} t={t}>
                <p className="wk-why">{p.why}</p>
                <DeskButton operation="bookmark" id={p.id} enabled={!savedSet.has(p.id)} label={t(savedSet.has(p.id) ? 'work.desk.remove' : 'work.desk.save')} />
              </PostCard>)}
            </section>
            <section id="applications" className="wk-block">
              <h2 className="sc-h">{t('work.mine.applications')}</h2>
              {!applications.length && <p>{t('work.mine.no_applications')}</p>}
              {applications.map(app => {
                const next = app.applicationStatus === 'hired' ? 'hired' : app.status !== 'open' ? 'closed' :
                  app.applicationStatus === 'submitted' ? 'sent' : app.applicationStatus === 'shortlisted' ? 'shortlisted' : 'closed';
                return <PostCard key={app.applicationId} post={app} t={t} locale={locale}>
                  <strong>{t(('work.application.status.'+app.applicationStatus) as MessageKey)}</strong>
                  <p className="sv-meta">{t('work.desk.history', { date: formatDate(app.lastUpdate, locale) })}</p>
                  <Link href={'/work/posts/'+app.id+'#apply'}>{t(('work.desk.'+next) as MessageKey)}</Link>
                </PostCard>;
              })}
            </section>
            <section id="saved" className="wk-block">
              <h2 className="sc-h">{t('work.desk.saved')}</h2>
              {!saved.length && <p>{t('work.desk.nosaved')}</p>}
              {saved.map(p => <PostCard key={p.id} post={p} t={t} locale={locale}>
                <DeskButton operation="bookmark" id={p.id} enabled={false} label={t('work.desk.remove')} />
              </PostCard>)}
            </section>
          </div>
          <div>
            <section id="searches" className="wk-block">
              <h2 className="sc-h">{t('work.desk.searches')}</h2>
              <p>{t(searches.length ? 'work.desk.alertHint' : 'work.desk.nosearch')}</p>
              {searches.map(s => <div key={s.id} className="wk-watch">
                <Link href={s.href}>{s.label}</Link>
                <div className="btn-row">
                  <DeskButton operation="alerts" id={s.id} enabled={!s.alerts} label={t(s.alerts ? 'work.desk.stop' : 'work.desk.start')} />
                  <DeskButton operation="forget" id={s.id} label={t('work.desk.clear')} />
                </div>
              </div>)}
              <Link href="/work">{t('work.search.submit')}</Link>
            </section>
            <section id="posts" className="wk-block">
              <h2 className="sc-h">{t('work.mine.posts')}</h2>
              {!posts.length && <p>{t('work.mine.no_posts')}</p>}
              <div className="btn-row">
                <Link className="btn btn-line" href="/work/employer">{t('work.employer.title')}</Link>
                <Link className="btn btn-gold" href="/work/posts/new">{t('work.board.post')}</Link>
              </div>
              {posts.map(post => <PostCard key={post.id} post={post} t={t} locale={locale}>
                <Link href={'/work/posts/'+post.id+'#applications'}>{t('work.post.applications_title')} · {post.applicationCount}</Link>
              </PostCard>)}
            </section>
          </div>
        </div>
      </div>
    </SiteShell>
  );
}
