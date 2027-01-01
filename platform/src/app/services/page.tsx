import type { Metadata } from 'next';
import { districtPreview } from '@/ui/site/share-meta';
import Link from 'next/link';
import { db } from '@/server/db/client';
import type { MessageKey } from '@/i18n';
import { SERVICE_CATEGORIES, SERVICE_CATEGORY_KEYS, type ServiceCategoryKey } from '@/config/services';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { GuideVideo } from '@/ui/site/guide-video';
import { DistrictScene } from '@/ui/site/art';
import { CategoryIcon, RequestCard, categoryName } from '@/ui/services/parts';
import { Rotulo } from '@/ui/site/rotulo';
import { getProviderProfile, listBoard } from '@/server/domains/services/service';
import { availabilityAction } from './actions';
import { loginHref } from '@/server/auth/return-path';
import { DistrictWorld } from '@/ui/first-light/district-world';
import { isFrontPage } from '@/ui/site/front-page';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return districtPreview('services', t('search.services.title'), t('search.services.description'));
}

/**
 * The request board. Urgent needs first, then the newest. Members only, like
 * the square: a request says where someone lives and what is wrong at home.
 */
export default async function ServicesBoard({ searchParams }: { searchParams: Promise<{ cat?: string; urgent?: string; page?: string; error?: string }> }) {
  const params = await searchParams;
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  const category = (SERVICE_CATEGORY_KEYS as readonly string[]).includes(params.cat ?? '') ? (params.cat as ServiceCategoryKey) : undefined;
  const urgentOnly = params.urgent === '1';
  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);
  const [board, provider] = userId ? await Promise.all([listBoard(db(), { viewerId: userId, category, urgentOnly, page, locale }), getProviderProfile(db(), userId)]) : [null, null];
  const availableToday = provider?.availableUntil ? provider.availableUntil > new Date() : false;
  const error = params.error && /^[a-z_.]+$/.test(params.error) ? params.error : null;
  const href = (next: { cat?: string; urgent?: boolean; page?: number }) => {
    const search = new URLSearchParams();
    if (next.cat) search.set('cat', next.cat);
    if (next.urgent) search.set('urgent', '1');
    if (next.page && next.page > 1) search.set('page', String(next.page));
    const text = search.toString();
    return text ? `/services?${text}` : '/services';
  };

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="services" tone="services">
      <DistrictWorld id="services" show={isFrontPage(params)} />
      {/* Servicios' own shape: a help desk. The question and "I need it today"
          on the left, someone at work on the right, and every kind of help
          laid out below as tiles. The guide film waits at the end. */}
      <section className="sv-hero">
        <Rotulo id="services" className="barrio-sign" />
        <div className="wrap sv-hero-in">
          <div className="sv-hero-text">
            <p className="eyebrow">{c.districts.services.name}</p>
            <h1>{t('services.board.title')}</h1>
            <p className="lead">{t('services.board.lead')}</p>
            <Link className="sv-today" href={member ? '/services/new?urgent=1' : loginHref('/services/new?urgent=1')}>
              <span className="sv-today-dot" aria-hidden="true" />
              <strong>{t('services.urgent.badge')}</strong>
              <span className="sv-today-go" aria-hidden="true">
                →
              </span>
            </Link>
            <div className="btn-row">
              <Link className="btn btn-gold" href={member ? '/services/new' : loginHref('/services/new')}>
                {t('services.board.ask')}
              </Link>
              <Link className="btn btn-line" href={member ? '/services/provider' : loginHref('/services/provider')}>
                {provider ? t('services.board.my_profile') : t('services.board.offer')}
              </Link>
              {member ? (
                <Link className="btn btn-line" href="/services/mine">
                  {t('services.board.mine')}
                </Link>
              ) : null}
            </div>
          </div>
          <div className="sv-hero-photo">
            <DistrictScene id="services" priority sizes="(min-width: 900px) 44vw, 100vw" />
          </div>
        </div>
      </section>

      <div className="wrap" style={{ paddingBottom: 56 }}>
        {error ? <p className="mk-error">{t(error as MessageKey)}</p> : null}

        {provider && provider.status === 'active' ? (
          <form action={availabilityAction} className={availableToday ? 'sv-available on' : 'sv-available'}>
            <input type="hidden" name="available" value={availableToday ? 'false' : 'true'} />
            <input type="hidden" name="back" value="board" />
            <div>
              <strong>{availableToday ? t('services.available.on') : t('services.available.off')}</strong>
              <p className="muted mb0">{t('services.available.explain')}</p>
            </div>
            <button className={availableToday ? 'btn btn-line' : 'btn btn-gold'} type="submit">
              {availableToday ? t('services.available.turn_off') : t('services.available.turn_on')}
            </button>
          </form>
        ) : null}

        {!board ? (
          <>
            <div className="sv-cats sv-tiles">
              {SERVICE_CATEGORIES.map((cat) => (
                <Link key={cat.key} className="sv-cat" href={loginHref(`/services?cat=${cat.key}`)}>
                  <span className="sv-icon" aria-hidden="true">
                    <CategoryIcon category={cat.key} />
                  </span>
                  <span>
                    <strong>{categoryName(t, cat.key)}</strong>
                    <span className="muted">{t(`services.category.${cat.key}.examples` as MessageKey)}</span>
                  </span>
                </Link>
              ))}
            </div>
            <div className="cm-gate card" style={{ marginTop: 24 }}>
              <p>{t('services.board.members_only')}</p>
              <div className="btn-row">
                <Link className="btn btn-gold" href={loginHref('/services')}>
                  {t('auth.sign_in_to_continue')}
                </Link>
                <Link className="btn btn-line" href={loginHref('/services', '/register')}>
                  {t('auth.submit_register')}
                </Link>
              </div>
            </div>
          </>
        ) : (
          <>
            <nav className="cm-tabs" aria-label={t('services.form.category')}>
              <Link href={href({ urgent: urgentOnly })} aria-current={category ? undefined : 'true'}>
                {t('community.square.all')}
              </Link>
              <Link href={href({ cat: category, urgent: !urgentOnly })} aria-current={urgentOnly ? 'true' : undefined} className="sv-tab-urgent">
                {t('services.urgent.badge')}
              </Link>
              {SERVICE_CATEGORIES.map((cat) => (
                <Link key={cat.key} href={href({ cat: cat.key, urgent: urgentOnly })} aria-current={category === cat.key ? 'true' : undefined}>
                  {categoryName(t, cat.key)}
                </Link>
              ))}
            </nav>
            {board.items.length === 0 ? (
              <div className="mk-empty">
                <p>{t('services.board.empty')}</p>
                <Link className="btn btn-gold" href={category ? `/services/new?cat=${category}` : '/services/new'}>
                  {t('services.board.ask')}
                </Link>
              </div>
            ) : (
              <div className="sv-list">
                {board.items.map((request) => (
                  <RequestCard key={request.id} request={request} t={t} locale={locale} />
                ))}
              </div>
            )}
            {board.page > 1 || board.hasMore ? (
              <nav className="mk-pager">
                {board.page > 1 ? (
                  <Link className="btn btn-line" href={href({ cat: category, urgent: urgentOnly, page: board.page - 1 })}>
                    {t('mercadito.browse.previous')}
                  </Link>
                ) : null}
                {board.hasMore ? (
                  <Link className="btn btn-line" href={href({ cat: category, urgent: urgentOnly, page: board.page + 1 })}>
                    {t('mercadito.browse.next')}
                  </Link>
                ) : null}
              </nav>
            ) : null}
          </>
        )}
        <div className="gv-end">
          <GuideVideo guideKey="servicios" title={t('guide.watch_title', { name: c.nav.services })} t={t} locale={locale} />
        </div>
        <p className="center mt">
          <Link href="/services/about">{t('services.board.how')}</Link>
        </p>
      </div>
    </SiteShell>
  );
}
