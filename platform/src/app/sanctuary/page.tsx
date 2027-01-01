import type { Metadata } from 'next';
import { districtPreview } from '@/ui/site/share-meta';
import Link from 'next/link';
import { db } from '@/server/db/client';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { GuideVideo } from '@/ui/site/guide-video';
import { PageScene } from '@/ui/site/art';
import { ChurchRow, WordCard } from '@/ui/sanctuary/parts';
import { followedChurches, listChurches, listDevotionals } from '@/server/domains/sanctuary/service';
import { PlacePicker } from '@/ui/components/place-picker';
import { placePickerLabels } from '@/ui/components/place-labels';
import { Rotulo } from '@/ui/site/rotulo';
import { ANY_PLACE, browsePlace } from '@/server/place-choice';
import { DAILY_KINDS, dailyLight, type DailyKind } from '@/i18n/daily';
import type { MessageKey } from '@/i18n/dictionaries/es';
import { currentLightDate, memberTimezone, readDailyKinds } from '@/server/domains/sanctuary/daily';
import { setDailyKindsAction } from './actions';
import { loginHref } from '@/server/auth/return-path';
import { DistrictWorld } from '@/ui/first-light/district-world';
import { isFrontPage } from '@/ui/site/front-page';
import { lookEnabled } from '@/server/domains/platform/looks';
import { FirstBlock } from '@/ui/site/first-block';

const KIND_LABEL: Record<DailyKind, MessageKey> = {
  prayer: 'sanctuary.daily.kind.prayer',
  saying: 'sanctuary.daily.kind.saying',
  quote: 'sanctuary.daily.kind.quote',
  blessing: 'sanctuary.daily.kind.blessing',
};

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return districtPreview('sanctuary', t('sanctuary.title'), t('sanctuary.lead'));
}

/**
 * Sanctuary, inside Community. Open to everyone to read: a church's words
 * and service times are meant to be found. Following a church, writing to
 * it, and registering one take an account.
 */
export default async function SanctuaryPage({ searchParams }: { searchParams: Promise<{ q?: string; place?: string; saved?: string }> }) {
  const query = await searchParams;
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  const { code: place, link: placeLink } = await browsePlace(query.place, locale);
  const search = (query.q ?? '').trim().slice(0, 80) || undefined;

  const [words, churches, mine, mineWords, kinds, timezone, focus] = await Promise.all([
    listDevotionals(db(), { locale, limit: 6 }),
    listChurches(db(), { locale, placeCode: place, query: search }),
    userId ? followedChurches(db(), { userId, locale }) : Promise.resolve([]),
    userId ? listDevotionals(db(), { locale, followedBy: userId, limit: 3 }) : Promise.resolve([]),
    userId ? readDailyKinds(db(), userId) : Promise.resolve([...DAILY_KINDS]),
    userId ? memberTimezone(db(), userId) : Promise.resolve(null),
    lookEnabled(db(), 'focus'),
  ]);
  const light = dailyLight(currentLightDate(timezone), kinds, locale);
  const yours = new Set(mineWords.map((word) => word.id));
  const others = words.filter((word) => !yours.has(word.id));
  // Nothing to show yet: no words, no churches, and nobody narrowing the list down.
  const opening = words.length === 0 && mineWords.length === 0 && churches.length === 0 && !search && !query.place;

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="sanctuary" tone="sanctuary">
      <DistrictWorld id="sanctuary" show={isFrontPage(query)} />
      {/* The Sanctuary's own shape: candlelight and a page of a book. A tall,
          quiet photograph with the title in its centre; then the day's light
          set like an epigraph, alone on the page; then the churches' words
          and their doors, in two columns. */}
      <section className="sc-hero">
        <Rotulo id="sanctuary" className="barrio-sign" />
        <PageScene name="sanctuary" className="sc-hero-photo" />
        <div className="sc-hero-glow" aria-hidden="true" />
        <div className="wrap sc-hero-in">
          <p className="eyebrow">{t('sanctuary.eyebrow')}</p>
          <h1>{t('sanctuary.title')}</h1>
          <p className="lead">{t('sanctuary.lead')}</p>
          {/* The district's two doors, in the first screen (docs/DISTRICT-FOCUS.md): asking for prayer, and bringing a church. */}
          {focus ? (
            <div className="hero-actions">
              <Link className="btn btn-gold" href="/sanctuary/prayer">
                {t('sanctuary.prayer_wall.cta')}
              </Link>
              <Link className="btn btn-line" href={member ? '/sanctuary/register' : loginHref('/sanctuary/register')}>
                {t('sanctuary.register.cta')}
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      <div className="wrap sc-light-wrap">
        <section id="daily" className="sc-daily sc-light" aria-labelledby="daily-title">
          <h2 id="daily-title" className="sc-light-title">
            {t('sanctuary.daily.title')}
          </h2>
          <p className="sc-sub">{t(KIND_LABEL[light.kind])}</p>
          <blockquote className="sc-daily-text">{light.text}</blockquote>
          <p className="muted sc-hint">{t('sanctuary.daily.note')}</p>
          {query.saved === 'daily' ? <p className="sc-daily-saved">{t('sanctuary.daily.saved')}</p> : null}
          <details className="sc-daily-pick" open={query.saved === 'daily'}>
            <summary>{t('sanctuary.daily.choose')}</summary>
            {member ? (
              <form action={setDailyKindsAction} className="sc-daily-form">
                {DAILY_KINDS.map((kind) => (
                  <label key={kind} className="sc-daily-box">
                    <input type="checkbox" name="kind" value={kind} defaultChecked={kinds.includes(kind)} />
                    <span>{t(KIND_LABEL[kind])}</span>
                  </label>
                ))}
                <button className="btn btn-line" type="submit">
                  {t('sanctuary.daily.save')}
                </button>
                <p className="muted sc-hint">{t('sanctuary.daily.choose_hint')}</p>
              </form>
            ) : (
              <p className="muted">
                <Link href={loginHref('/sanctuary')}>{t('sanctuary.daily.sign_in')}</Link>
              </p>
            )}
          </details>
        </section>
      </div>

      <div className="wrap sc-page">
        <div className="sc-main">
          {/* No words and no churches anywhere yet: one "be the first" block instead of two empty boxes (docs/DISTRICT-FOCUS.md). */}
          {focus && opening ? (
            <FirstBlock
              t={t}
              title={t('first.sanctuary.title')}
              text={t('first.sanctuary.text')}
              example={{ icon: 'sanctuary', title: t('first.sanctuary.example_title'), lines: [t('first.sanctuary.example_1'), t('first.sanctuary.example_2'), t('first.sanctuary.example_3')] }}
              actions={
                <Link className="btn btn-gold" href={member ? '/sanctuary/register' : loginHref('/sanctuary/register')}>
                  {t('sanctuary.register.cta')}
                </Link>
              }
            />
          ) : null}
          {focus && opening ? null : (
          <section aria-labelledby="today">
            <h2 id="today" className="sc-h">
              {t('sanctuary.today.title')}
            </h2>
            <p className="muted sc-honest">{t('sanctuary.honest')}</p>
            {mineWords.length > 0 ? (
              <>
                <p className="sc-sub">{t('sanctuary.today.yours')}</p>
                <div className="sc-words">
                  {mineWords.map((word) => (
                    <WordCard key={word.id} word={word} t={t} locale={locale} />
                  ))}
                </div>
              </>
            ) : null}
            {others.length === 0 && mineWords.length === 0 ? (
              <div className="sc-empty">
                <p>{t('sanctuary.today.empty')}</p>
              </div>
            ) : (
              <div className="sc-words">
                {others.map((word) => (
                  <WordCard key={word.id} word={word} t={t} locale={locale} />
                ))}
              </div>
            )}
          </section>
          )}

          {focus && opening ? null : (
          <section aria-labelledby="churches" className="sc-section">
            <h2 id="churches" className="sc-h">
              {t('sanctuary.churches.title')}
            </h2>
            <p className="muted">{t('sanctuary.churches.lead')}</p>
            <form className="sc-filter" action="/sanctuary">
              <label>
                <span className="sr-only">{t('sanctuary.churches.search')}</span>
                <input name="q" placeholder={t('sanctuary.churches.search')} defaultValue={search ?? ''} maxLength={80} />
              </label>
              <label>
                <span className="sr-only">{t('sanctuary.churches.place')}</span>
                <PlacePicker name="place" value="code" labels={placePickerLabels(t, { any: true })} initial={placeLink} anyValue={ANY_PLACE} />
              </label>
              <button className="btn btn-line" type="submit">
                {t('sanctuary.churches.filter')}
              </button>
            </form>
            {churches.length === 0 ? (
              <div className="sc-empty">
                <p>{t('sanctuary.churches.empty')}</p>
                <Link className="btn btn-gold" href={member ? '/sanctuary/register' : loginHref('/sanctuary/register')}>
                  {t('sanctuary.register.cta')}
                </Link>
              </div>
            ) : (
              <div className="sc-churches">
                {churches.map((church) => (
                  <ChurchRow key={church.id} church={church} t={t} />
                ))}
              </div>
            )}
          </section>
          )}
        </div>

        <aside className="sc-side">
          <section className="card sc-card">
            <h2 className="sc-h-sm">{t('sanctuary.mine.title')}</h2>
            {mine.length === 0 ? (
              <p className="muted">{t('sanctuary.mine.none')}</p>
            ) : (
              <div className="sc-churches compact">
                {mine.map((church) => (
                  <ChurchRow key={church.id} church={church} t={t} />
                ))}
              </div>
            )}
            {mine.some((church) => church.next) ? <p className="muted sc-hint">{t('sanctuary.local_time')}</p> : null}
          </section>

          <section className="card sc-card sc-prayer">
            <h2 className="sc-h-sm">{t('sanctuary.prayer_wall.title')}</h2>
            <p>{t('sanctuary.prayer_wall.text')}</p>
            <Link className="btn btn-line" href="/sanctuary/prayer">
              {t('sanctuary.prayer_wall.cta')}
            </Link>
          </section>

          <section className="card sc-card">
            <div className="btn-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <Link className="btn btn-gold" href={member ? '/sanctuary/register' : loginHref('/sanctuary/register')}>
                {t('sanctuary.register.cta')}
              </Link>
              {member ? (
                <Link className="btn btn-line" href="/sanctuary/manage">
                  {t('sanctuary.manage.cta')}
                </Link>
              ) : null}
            </div>
            <p className="muted sc-hint">{t('sanctuary.form.intro')}</p>
          </section>
        </aside>
      </div>
      <div className="wrap gv-end" style={{ paddingBottom: 64 }}>
        <GuideVideo guideKey="santuario" title={t('guide.watch_title', { name: c.nav.sanctuary })} t={t} locale={locale} />
      </div>
    </SiteShell>
  );
}
