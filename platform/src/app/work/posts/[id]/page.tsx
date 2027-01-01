import { interviews } from '@/server/domains/work/interviews';
import { savedIds } from '@/server/domains/work/desk';
import { Meeting } from '@/ui/work/Meeting';
import { DeskButton } from '@/ui/work/DeskButton';
import { ApplicantSearch } from '@/ui/work/ApplicantSearch';
import { ApplicationMessage } from '@/ui/work/ApplicationMessage';
import type { Metadata } from 'next';
import { previewMetadata } from '@/ui/site/share-meta';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/server/db/client';
import type { MessageKey } from '@/i18n';
import { WORK_RULES } from '@/config/business-rules';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { formatDate } from '@/ui/mercadito/format';
import { whatsappLink } from '@/server/domains/mercadito/rules';
import { hasPermission } from '@/server/domains/access/authorize';
import { getPost, getProfile, WORK_REPORT_CATEGORIES, workPricingRules } from '@/server/domains/work/service';
import { actionCost, getBalance } from '@/server/domains/tokens/service';
import { FeatureOffer } from '@/ui/promotion/feature-offer';
import { ShareOnWhatsApp } from '@/ui/site/share-whatsapp';
import { serverEnv } from '@/config/env';
import { applicationStepAction, applyAction, closePostAction, featurePostAction, reportWorkAction } from '../../actions';
import { loginHref } from '@/server/auth/return-path';
import { JsonLd } from '@/ui/site/json-ld';
import { jobPostingData } from '@/ui/site/structured-data';
import { countryOf } from '@/server/domains/geography/service';
import { isDemoSubject } from '@/server/domains/platform/demo';
import { siteUrl } from '@/server/seo';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; applied?: string; published?: string; reported?: string; feature?: string; stage?: string; meeting?: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  if (!UUID.test(id)) return {};
  const { locale } = await siteContext();
  const found = await getPost(db(), { postId: id, viewerId: null, viewerIsModerator: false, locale });
  return found ? previewMetadata({ title: `${found.post.title} · ${found.post.payText}`, description: found.post.description }) : { robots: { index: false } };
}

export default async function WorkPostPage({ params, searchParams }: Params) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  const moderator = userId ? await hasPermission(db(), userId, 'work.moderate') : false;
  const [found, profile] = await Promise.all([getPost(db(), { postId: id, viewerId: userId, viewerIsModerator: moderator, locale }), userId ? getProfile(db(), userId) : Promise.resolve(null)]);
  if (!found) notFound();
  const { post, isEmployer, applications, myApplication, employerWhatsapp, employerReputation } = found;
  const page = `/work/posts/${post.id}`;
  const [meetings, bookmarks] = userId ? await Promise.all([interviews(db(), userId, id), savedIds(db(), userId)]) : [[], []] as const;
  const bookmarked = bookmarks.some(key => key === id);
  const stages = ['submitted', 'shortlisted', 'hired', 'declined']
    .map(value => ({ value, count: applications.filter(app => app.status === value).length }))
    .filter(stage => stage.count > 0);
  const stage = stages.find(item => item.value === query.stage)?.value;
  const visible = stage ? applications.filter(app => app.status === stage) : applications;
  const error = query.error && /^[a-z_.]+$/.test(query.error) ? query.error : null;
  // What featuring costs and whether the employer can pay: only they see it.
  const feature =
    isEmployer && post.status === 'open' && userId
      ? await Promise.all([actionCost(db(), 'work.feature_post'), getBalance(db(), userId), workPricingRules(db())]).then(([cost, balance, rules]) =>
          cost === null ? null : { cost, balance, days: rules.featureDays },
        )
      : null;
  const limits = { min: WORK_RULES.messageMinLength, max: WORK_RULES.messageMaxLength, limit: WORK_RULES.maxOpenApplicationsPerCandidate };
  const [country, demo] = await Promise.all([countryOf(db(), post.locationId), isDemoSubject(db(), post.id)]);
  const structured = jobPostingData(post, { url: `${siteUrl()}${page}`, country, demo });

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="work" tone="work">
      {structured ? <JsonLd data={structured} /> : null}
      <div className="wrap cm-column" style={{ padding: '28px var(--gutter) 56px' }}>
        <p>
          <Link href={isEmployer ? '/work/mine' : '/work'}>← {t('work.back')}</Link>
        </p>
        {query.meeting && <p className="mk-banner" role="status">{t('work.meet.done')}</p>}
        {query.published ? <p className="mk-banner" role="status">{t('work.post.published')}</p> : null}
        {query.applied ? <p className="mk-banner" role="status">{t('work.post.applied')}</p> : null}
        {query.reported ? <p className="mk-banner" role="status">{t('services.report.done', { code: query.reported.slice(0, 16) })}</p> : null}
        {error ? <p className="mk-error">{t(error as MessageKey, limits)}</p> : null}

        <article className="sv-detail">
          {post.featured ? <span className="mk-featured-tag">{t('mercadito.feature.tag')}</span> : null}
          <p className="sv-kicker">
            {t(`work.kind.${post.kind}` as MessageKey)} · {t(`work.field.${post.field}` as MessageKey)} · {t(`work.status.${post.status}` as MessageKey)}
          </p>
          <h1 className="h-md">{post.title}</h1>
          <p className="wk-pay big">{post.payText}</p>
          {post.status === 'open' ? (
            <ShareOnWhatsApp label={t('share.whatsapp')} text={t('share.job', { title: post.title, pay: post.payText, url: `${serverEnv().APP_URL.replace(/\/$/, '')}/work/posts/${post.id}` })} />
          ) : null}
          <p className="sv-meta">
            {post.companyName ? `${post.companyName} · ` : ''}
            {post.employerVerified ? <span className="wk-verified">✓ {t(`work.employer.verified_${post.employerVerified}` as MessageKey)} · </span> : null}
            {post.placeName} · {t(`work.place_mode.${post.placeMode}` as MessageKey)} · {t(`work.employment.${post.employment}` as MessageKey)}
          </p>
          <p className="sv-meta">
            {t('work.post.by', { name: post.employerName, score: employerReputation })} · {formatDate(post.createdAt, locale)} · {post.status === 'open' ? t('work.post.open_until', { date: formatDate(post.expiresAt, locale) }) : t(`work.status.${post.status}` as MessageKey)}
          </p>
          {!isEmployer && (post.status === 'open' || bookmarked) && (member
            ? <DeskButton id={post.id} operation="bookmark" enabled={!bookmarked} label={t(bookmarked ? 'work.desk.remove' : 'work.desk.save')} />
            : <Link href={loginHref(page)} className="btn btn-line">{t('work.desk.save')}</Link>)}
          <p className="cm-body">{post.description}</p>
          {post.requirements ? (
            <>
              <h2 className="sc-h-sm">{t('work.post.requirements')}</h2>
              <p className="cm-body">{post.requirements}</p>
            </>
          ) : null}
          <p className="an-warning">{t('work.post.never_pay')}</p>
        </article>

        {isEmployer ? (
          <section id="applications" className="sc-section">
            <h2 className="sc-h">{t('work.post.applications_title')}</h2>
            {applications.length === 0 ? (
              <p className="muted">{t('work.post.no_applications')}</p>
            ) : (
              <div className="sv-responses" key={stage || 'all'}>
                {visible.length > 1 && <ApplicantSearch label={t('work.desk.find')} />}
                {stages.length > 1 && <nav className="btn-row" aria-label={t('work.post.applications_title')}>
                  <Link href={page + '#applications'} className={stage ? 'btn btn-line' : 'btn btn-gold'} aria-current={!stage ? 'page' : undefined}>
                    {t('work.search.all')} ({applications.length})
                  </Link>
                  {stages.map(item => (
                    <Link key={item.value} href={page + '?stage=' + item.value + '#applications'}
                      aria-current={stage === item.value ? 'page' : undefined}
                      className={stage === item.value ? 'btn btn-gold' : 'btn btn-line'}>
                      {t(`work.application.status.${item.value}` as MessageKey)} ({item.count})
                    </Link>
                  ))}
                </nav>}
                {visible.map((app) => (
                  <div key={app.id} className={app.status === 'hired' || app.status === 'shortlisted' ? 'card sv-response chosen' : 'card sv-response'}>
                    <p className="sv-kicker">{t(`work.application.status.${app.status}` as MessageKey)}</p>
                    {app.candidate ? (
                      <div className="sv-provider">
                        <p className="sv-provider-name">
                          <Link href={`/work/pros/${app.candidate.yayId}`}>{app.candidate.displayName}</Link>
                        </p>
                        <p className="sv-meta">{app.candidate.headline} · {app.candidate.placeName}</p>
                        {app.candidate.skills && <p className="sv-meta">{app.candidate.skills}</p>}
                        <p className="sv-meta">
                          {t('services.provider.reputation', { score: app.candidate.reputation })}
                          {app.candidate.experienceYears !== null ? ` · ${t('work.profile.years', { count: app.candidate.experienceYears })}` : ''}
                        </p>
                      </div>
                    ) : null}
                    <p className="cm-body">{app.message}</p>
                    {post.status === 'open' && app.status === 'shortlisted' && app.whatsappE164 &&
                      <Meeting postId={id} applicationId={app.id} employer t={t} locale={locale} slot={meetings.find(m => m.applicationId === app.id)} />}
                    <div className="btn-row">
                      {app.whatsappE164 ? (
                        <a className="btn mk-wa" href={whatsappLink(app.whatsappE164, t('work.post.whatsapp_to_candidate', { title: post.title }))} target="_blank" rel="noopener noreferrer">
                          {t('services.response.whatsapp')}
                        </a>
                      ) : null}
                    </div>
                    {post.status === 'open' && (app.status === 'submitted' || app.status === 'shortlisted') ? (
                      <form action={applicationStepAction} className="mk-form" style={{ maxWidth: 'none', marginTop: 12 }}>
                        <input type="hidden" name="postId" value={post.id} />
                        <input type="hidden" name="applicationId" value={app.id} />
                        <label>
                          {t('work.post.note')}
                          <textarea name="note" maxLength={1000} style={{ minHeight: 60 }} />
                        </label>
                        <div className="btn-row">
                          {app.status === 'submitted' ? (
                            <button className="btn btn-line" type="submit" name="step" value="shortlist">
                              {t('work.post.shortlist')}
                            </button>
                          ) : null}
                          <button className="btn btn-gold" type="submit" name="step" value="hire">
                            {t('work.post.hire')}
                          </button>
                          <button className="btn btn-line" type="submit" name="step" value="decline">
                            {t('work.post.decline')}
                          </button>
                        </div>
                      </form>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
            {feature ? (
              <div style={{ marginTop: 18 }}>
                <FeatureOffer
                  t={t}
                  locale={locale}
                  action={featurePostAction}
                  hidden={{ postId: post.id }}
                  featuredUntil={post.featuredUntil}
                  cost={feature.cost}
                  balance={feature.balance}
                  days={feature.days}
                  outcome={query.feature ?? null}
                  titleKey="promotion.title_post"
                  bodyKey="promotion.body_post"
                />
              </div>
            ) : null}
            {post.status === 'open' ? (
              <div className="btn-row" style={{ marginTop: 18 }}>
                <form action={closePostAction}>
                  <input type="hidden" name="postId" value={post.id} />
                  <input type="hidden" name="outcome" value="filled" />
                  <button className="btn btn-gold" type="submit">
                    {t('work.post.filled')}
                  </button>
                </form>
                <form action={closePostAction}>
                  <input type="hidden" name="postId" value={post.id} />
                  <input type="hidden" name="outcome" value="closed" />
                  <button className="btn btn-line" type="submit">
                    {t('work.post.close')}
                  </button>
                </form>
              </div>
            ) : null}
          </section>
        ) : (
          <section id="apply" className="sc-section">
            {myApplication ? (
              <div className="card">
                <p className="mb0">
                  <strong>{t(`work.application.status.${myApplication.status}` as MessageKey)}</strong>
                </p>
                {post.status !== 'open' && ['submitted','shortlisted'].includes(myApplication.status) && (
                  <p className="muted">{t('work.error.closed')}</p>
                )}
                {myApplication.status === 'shortlisted' && <Meeting postId={id} applicationId={myApplication.id} employer={false} t={t} locale={locale} slot={meetings.find(m => m.applicationId === myApplication.id)} />}
                {myApplication.decisionNote ? <p className="muted">{myApplication.decisionNote}</p> : null}
                {employerWhatsapp ? (
                  <a className="btn mk-wa" style={{ marginTop: 10 }} href={whatsappLink(employerWhatsapp, t('work.post.whatsapp_to_employer', { title: post.title }))} target="_blank" rel="noopener noreferrer">
                    {t('work.post.contact_employer')}
                  </a>
                ) : null}
                {myApplication.status === 'submitted' || myApplication.status === 'shortlisted' ? (
                  <form action={applicationStepAction} style={{ marginTop: 10 }}>
                    <input type="hidden" name="postId" value={post.id} />
                    <input type="hidden" name="applicationId" value={myApplication.id} />
                    <input type="hidden" name="step" value="withdraw" />
                    <button className="btn btn-line" type="submit">
                      {t('animals.application.withdraw')}
                    </button>
                  </form>
                ) : null}
              </div>
            ) : post.status !== 'open' ? (
              <p className="muted">{t('work.error.closed')}</p>
            ) : !member ? (
              <div className="cm-gate card">
                <p>{t('work.post.sign_in_to_apply')}</p>
                <Link className="btn btn-gold" href={loginHref(`/work/posts/${post.id}`)}>
                  {t('auth.sign_in_to_continue')}
                </Link>
              </div>
            ) : !profile ? (
              <div className="card">
                <p>{t('work.post.need_profile')}</p>
                <Link className="btn btn-gold" href={`/work/profile?next=${post.id}`}>
                  {t('work.board.create_profile')}
                </Link>
              </div>
            ) : (
              <form action={applyAction} className="mk-form" style={{ maxWidth: 'none' }}>
                <input type="hidden" name="postId" value={post.id} />
                <h2 className="sc-h">{t('work.post.apply_title')}</h2>
                <p className="muted">{t('work.post.apply_lead')}</p>
                <ApplicationMessage min={limits.min} max={limits.max}
                  label={t('work.post.message')} hint={t('work.post.message_hint')}
                  button={t('work.search.draft')} review={t('work.search.review')}
                  starter={t('work.search.starter', { title: post.title, headline: profile.headline })} />
                <button className="btn btn-gold" type="submit">
                  {t('work.post.apply_submit')}
                </button>
              </form>
            )}

            {member ? (
              <details className="card sc-section">
                <summary style={{ cursor: 'pointer', fontWeight: 700 }}>{t('work.report.title')}</summary>
                <form action={reportWorkAction} className="mk-form" style={{ marginTop: 12, maxWidth: 'none' }}>
                  <input type="hidden" name="subject" value="post" />
                  <input type="hidden" name="subjectId" value={post.id} />
                  <input type="hidden" name="from" value={page} />
                  <label>
                    {t('services.report.category')}
                    <select name="category" required defaultValue="">
                      <option value="" disabled>
                        {t('mercadito.form.choose')}
                      </option>
                      {WORK_REPORT_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {t(`work.report.category.${category}` as MessageKey)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t('services.report.description')}
                    <textarea name="description" maxLength={1000} style={{ minHeight: 70 }} />
                  </label>
                  <button className="btn btn-line" type="submit">
                    {t('services.report.submit')}
                  </button>
                </form>
              </details>
            ) : null}
          </section>
        )}
      </div>
    </SiteShell>
  );
}
