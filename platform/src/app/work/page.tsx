import { DeskButton } from '@/ui/work/DeskButton';
import { savedIds } from '@/server/domains/work/desk';
import type { Metadata } from 'next';
import { districtPreview } from '@/ui/site/share-meta';
import Link from 'next/link';
import { db } from '@/server/db/client';
import type { MessageKey } from '@/i18n';
import { workSearch, type WorkQuery } from '@/server/domains/work/search';
import { WORK_FIELDS, EMPLOYMENT_TYPES } from '@/config/work';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { GuideVideo } from '@/ui/site/guide-video';
import { DistrictScene } from '@/ui/site/art';
import { PostCard } from '@/ui/work/parts';
import { getProfile, listPosts } from '@/server/domains/work/service';
import { PlacePicker } from '@/ui/components/place-picker';
import { placePickerLabels } from '@/ui/components/place-labels';
import { Rotulo } from '@/ui/site/rotulo';
import { ANY_PLACE, browsePlace, widenWhenEmpty } from '@/server/place-choice';
import { WidenedNote } from '@/ui/site/widened-note';
import { loginHref } from '@/server/auth/return-path';
import { DistrictWorld } from '@/ui/first-light/district-world';
import { lookEnabled } from '@/server/domains/platform/looks';
import { FirstBlock } from '@/ui/site/first-block';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return districtPreview('work', t('search.work.title'), t('search.work.description'));
}

/** The work board. Public: a job nobody sees fills nobody's table. Applying takes an account and a profile. */
export default async function WorkBoard({ searchParams }: { searchParams: Promise<WorkQuery> }) {
  const search = workSearch(await searchParams);
  const { q, filters } = search;
  const { page, field, kind, employment, remoteOnly: remote } = filters;
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  const { code: place, link: placeLink } = await browsePlace(search.place, locale);
  const narrowed = Boolean(q || field || kind || remote || employment || place || page > 1);
  const [{ result: posts, chosen, widenedTo }, profile, focus, bookmarks] = await Promise.all([
    widenWhenEmpty(place, page, locale, (code) => listPosts(db(), { locale, viewerId: userId, ...filters, placeCode: code })),
    userId ? getProfile(db(), userId) : Promise.resolve(null),
    lookEnabled(db(), 'focus'),
    userId ? savedIds(db(), userId) : Promise.resolve([] as string[]),
  ]);
  const href = (to: number) => search.href(to, widenedTo?.code ?? placeLink);
  const reset = '/work?place=all';
  const profileLink = member ? '/work/profile' : loginHref('/work/profile');

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="work" tone="work">
      <DistrictWorld id="work" show={!narrowed} />
      {/* Trabajo's own shape: a job board. A banner with the search right in
          it, as people look for work by searching first; then the offers in
          one long list, with the board's rules pinned beside them. */}
      <section className="wk-hero">
        <Rotulo id="work" className="barrio-sign" />
        <div className="wk-hero-art" aria-hidden="true">
          <DistrictScene id="work" priority sizes="(min-width: 900px) 60vw, 100vw" />
        </div>
        <div className="wrap wk-hero-in">
          <p className="eyebrow">{c.districts.work.name}</p>
          <h1>{t('work.board.title')}</h1>
          <p className="lead">{t('work.board.lead')}</p>
          <div className="btn-row">
            <Link className="btn btn-gold" href={member ? '/work/profile' : loginHref('/work/profile')}>
              {profile ? t('work.board.my_profile') : t('work.board.create_profile')}
            </Link>
            <Link className="btn btn-line" href={member ? '/work/posts/new' : loginHref('/work/posts/new')}>
              {t('work.board.post')}
            </Link>
            {member ? (
              <Link className="btn btn-line" href="/work/mine">
                {t('work.desk.title')}
              </Link>
            ) : null}
          </div>
          <form className="sc-filter wk-search" action="/work" role="search" key={href(page)}>
            <label className="wk-query">
              <span className="sr-only">{t('work.search.query')}</span>
              <input type="search" name="q" maxLength={80} defaultValue={q} placeholder={t('work.search.query')} />
            </label>
            <button className="btn btn-gold" type="submit">
              {t('work.search.submit')}
            </button>
            {narrowed && <Link className="btn btn-line" href={reset}>{t('work.search.reset')}</Link>}
            <details className="wk-filters" open={!!(field || kind || employment || place || remote)}>
              <summary>{t('work.search.filters')}</summary>
              <div>
                <label>
                  <span className="sr-only">{t('work.form.field')}</span>
                  <select name="field" defaultValue={field ?? ''}>
                    <option value="">{t('work.filter.any_field')}</option>
                    {WORK_FIELDS.map((value) => (
                      <option key={value} value={value}>
                        {t(`work.field.${value}` as MessageKey)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="sr-only">{t('work.form.kind')}</span>
                  <select name="employment" defaultValue={employment === 'freelance' ? 'project' : employment ?? kind ?? ''}>
                    <option value="">{t('work.filter.any_kind')}</option>
                    <option value="job">{t('work.kind.job')}</option>
                    <option value="project">{t('work.kind.project')}</option>
                    {EMPLOYMENT_TYPES.filter(value => value !== 'freelance').map(value => (
                      <option key={value} value={value}>{t(`work.employment.${value}` as MessageKey)}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="sr-only">{t('work.form.location')}</span>
                  <PlacePicker name="place" value="code" labels={placePickerLabels(t, { any: true })} initial={placeLink} anyValue={ANY_PLACE} />
                </label>
                <label className="wk-check">
                  <input type="checkbox" name="remote" value="1" defaultChecked={remote} /> {t('work.filter.remote')}
                </label>
              </div>
            </details>
          </form>
          {member && <DeskButton operation="save" query={search.href(1, place || ANY_PLACE).split('?')[1] || ''}
            label={t('work.desk.keep')} watch={t('work.desk.watch')} />}
          {profile && !narrowed && <div className="btn-row">
            {WORK_FIELDS.filter(value => profile.fields.includes(value)).map(value => (
              <Link className="btn btn-line" key={value} href={'/work?field=' + value + '&place=all'}>
                {t(`work.field.${value}` as MessageKey)}
              </Link>
            ))}
          </div>}
        </div>
      </section>

      <div className="wrap wk-layout">
        <div className="wk-list">
          <WidenedNote t={t} chosen={chosen} widenedTo={widenedTo} />
          {posts.items.length === 0 && (narrowed || !focus) && <section className="card">
            <h2 className="sc-h">{t(narrowed ? 'work.board.empty' : 'work.search.none')}</h2>
            <p>{t('work.profile.open_to_work_hint')}</p>
            <div className="btn-row">
              <Link className="btn btn-gold" href={profileLink}>{t(profile?.openToWork ? 'work.board.my_profile' : 'work.search.alerts')}</Link>
              {place && <Link className="btn btn-line" href={search.href(1, ANY_PLACE)}>{t('work.search.wider')}</Link>}
              {narrowed && <Link className="btn btn-line" href={reset}>{t('work.search.reset')}</Link>}
            </div>
          </section>}
          {posts.items.length === 0 && focus && !narrowed ? (
            // No open offers anywhere yet: one "be the first" block (docs/DISTRICT-FOCUS.md).
            <FirstBlock
              t={t}
              title={t('work.search.none')}
              text={t('work.profile.open_to_work_hint')}
              example={{ icon: 'work', title: t('first.work.example_title'), lines: [t('first.work.example_1'), t('first.work.example_2'), t('first.work.example_3')] }}
              actions={<>
                <Link className="btn btn-gold" href={profileLink}>{t(profile?.openToWork ? 'work.board.my_profile' : 'work.search.alerts')}</Link>
                <Link className="btn btn-line" href={member ? '/work/posts/new' : loginHref('/work/posts/new')}>{t('first.work.title')}</Link>
              </>}
            />
          ) : posts.items.length ? (
            <div className="sv-list">
              {posts.items.map((post) => (
                <PostCard key={post.id} post={post} t={t} locale={locale}>
                  {member && !post.owned && <DeskButton operation="bookmark" id={post.id} enabled={!bookmarks.includes(post.id)}
                    label={t(bookmarks.includes(post.id) ? 'work.desk.remove' : 'work.desk.save')} />}
                </PostCard>
              ))}
            </div>
          ) : null}
          {posts.page > 1 || posts.hasMore ? (
            <nav className="mk-pager">
              {posts.page > 1 ? (
                <Link className="btn btn-line" href={href(posts.page - 1)}>
                  {t('mercadito.browse.previous')}
                </Link>
              ) : null}
              {posts.hasMore ? (
                <Link className="btn btn-line" href={href(posts.page + 1)}>
                  {t('mercadito.browse.next')}
                </Link>
              ) : null}
            </nav>
          ) : null}
        </div>
        <aside className="wk-side">
          <div className="wk-principles wk-rules">
            <p>
              <strong>{t('work.principle.pay_title')}</strong> {t('work.principle.pay_text')}
            </p>
            <p>
              <strong>{t('work.principle.fee_title')}</strong> {t('work.principle.fee_text')}
            </p>
            <p>
              <strong>{t('work.principle.verified_title')}</strong> {t('work.principle.verified_text')}
            </p>
            <p className="muted mb0">{t('work.principle.free_now')}</p>
          </div>
        </aside>
      </div>

      <div className="wrap gv-end" style={{ paddingBottom: 56 }}>
        <GuideVideo guideKey="trabajo" title={t('guide.watch_title', { name: c.nav.work })} t={t} locale={locale} />
        <p className="center mt">
          <Link href="/work/about">{t('work.board.how')}</Link>
        </p>
      </div>
    </SiteShell>
  );
}
