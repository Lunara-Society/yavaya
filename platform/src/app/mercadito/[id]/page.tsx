import { TradeVisit } from "@/ui/trade/events";
import type { Metadata } from 'next';
import { previewMetadata } from '@/ui/site/share-meta';
import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/server/db/client';
import { serverEnv } from '@/config/env';
import type { MessageKey } from '@/i18n';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { TrustShieldCard } from '@/ui/components/trust-shield';
import { formatDate, formatPrice } from '@/ui/mercadito/format';
import { Gallery } from '@/ui/mercadito/gallery';
import { buildTrustShield } from '@/server/domains/trust/shield';
import { hasPermission } from '@/server/domains/access/authorize';
import { getListing, nextRenewalAt, pricingRules, renewalRules, similarListings, type ListingDetail } from '@/server/domains/mercadito/service';
import { actionCost, getBalance } from '@/server/domains/tokens/service';
import { ListingCard } from '@/ui/mercadito/listing-card';
import { OPEN_STATUSES, PUBLIC_STATUSES, whatsappLink } from '@/server/domains/mercadito/rules';
import { LISTING_REPORT_CATEGORIES } from '@/server/domains/mercadito/moderation';
import { ShareOnWhatsApp } from '@/ui/site/share-whatsapp';
import { closeListingAction, featureListingAction, renewListingAction, reportListingAction, reserveListingAction } from '../actions';
import { loginHref } from '@/server/auth/return-path';
import { JsonLd } from '@/ui/site/json-ld';
import { listingData } from '@/ui/site/structured-data';
import { isDemoSubject } from '@/server/domains/platform/demo';
import { siteUrl } from '@/server/seo';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ reported?: string; report?: string; feature?: string; renew?: string }> };

/**
 * Who may see a listing: anyone while it is up or once sold; only its seller
 * and moderators after it was withdrawn or removed.
 */
async function visibleListing(id: string, locale: string, userId: string | null): Promise<ListingDetail | null> {
  if (!UUID.test(id)) return null;
  const listing = await getListing(db(), id, locale);
  if (!listing) return null;
  if ((PUBLIC_STATUSES as readonly string[]).includes(listing.status)) return listing;
  if (!userId) return null;
  if (listing.seller.userId === userId) return listing;
  return (await hasPermission(db(), userId, 'listings.moderate')) ? listing : null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const { locale, userId } = await siteContext();
  const listing = await visibleListing(id, locale, userId);
  if (!listing) return {};
  return previewMetadata({
    title: `${listing.title} · ${formatPrice(listing.priceMinor, listing.currencyCode, locale)}`,
    description: [listing.placeTrail[0], listing.description].filter(Boolean).join(' — '),
    imageId: listing.photos[0]?.mediaId,
    alt: listing.title,
  });
}

export default async function ListingPage({ params, searchParams }: Params) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  const listing = await visibleListing(id, locale, userId);
  if (!listing) notFound();

  const [shield, similar, demo] = await Promise.all([
    buildTrustShield(db(), listing.seller.userId),
    similarListings(db(), { listingId: listing.id, category: listing.category, locale }),
    isDemoSubject(db(), listing.id),
  ]);
  const own = userId === listing.seller.userId;
  // What featuring costs, and whether the seller can pay: only the seller sees it.
  const feature = own
    ? await Promise.all([actionCost(db(), 'mercadito.feature_listing'), getBalance(db(), userId!), pricingRules(db())]).then(
        ([cost, balance, rules]) => ({ cost, balance, days: rules.featureDays, outcome: query.feature ?? null }),
      )
    : null;
  // Renewing, likewise: its price, and when it is next allowed.
  const renew =
    own && feature
      ? await renewalRules(db()).then((rules) => ({
          cost: rules.cost,
          balance: feature.balance,
          nextAt: nextRenewalAt(listing, rules.cooldownHours),
          hours: rules.cooldownHours,
          outcome: query.renew ?? null,
        }))
      : null;
  const listingUrl = `${serverEnv().APP_URL.replace(/\/$/, '')}/mercadito/${listing.id}`;
  const structured = listingData(listing, { url: listingUrl, base: siteUrl(), category: t(`mercadito.category.${listing.category}` as MessageKey), demo });

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="mercadito" tone="mercadito">
      {!own && <TradeVisit subject={listing.id}/>}
      {structured ? <JsonLd data={structured} /> : null}
      <div className="wrap">
        <p style={{ marginTop: 18 }}>
          <Link href="/mercadito">← {t('mercadito.listing.back')}</Link>
        </p>

        <div className="mk-detail">
          <div>
            {listing.status !== 'published' ? (
              <p className="mk-banner" role="status">
                {t(`mercadito.listing.banner_${listing.status}` as MessageKey)}
              </p>
            ) : null}

            <Gallery
              photos={listing.photos}
              altFor={listing.photos.map((_, i) =>
                t('mercadito.listing.photo_alt', { n: i + 1, total: listing.photos.length, title: listing.title }),
              )}
            />

            <h1 className="h-md" style={{ marginTop: 20 }}>
              {listing.title}
            </h1>
            <p className="mk-price">{formatPrice(listing.priceMinor, listing.currencyCode, locale)}</p>

            <dl className="mk-facts">
              <dt>{t('mercadito.listing.category')}</dt>
              <dd>
                <Link href={`/mercadito?cat=${listing.category}`}>
                  {t(`mercadito.category.${listing.category}` as MessageKey)}
                </Link>
              </dd>
              <dt>{t('mercadito.listing.condition')}</dt>
              <dd>{t(`mercadito.condition.${listing.condition}` as MessageKey)}</dd>
              <dt>{t('mercadito.listing.place')}</dt>
              <dd>{listing.placeTrail.join(', ')}</dd>
            </dl>
            <p className="muted">{t('mercadito.listing.published_on', { date: formatDate(listing.publishedAt, locale) })}</p>

            <h2 className="h-md" style={{ marginTop: 24, fontSize: '1.3rem' }}>
              {t('mercadito.listing.description')}
            </h2>
            <p className="mk-desc">{listing.description}</p>
            {/* "Padrino del barrio": whose thing it really is, as they agreed. */}
            {listing.behalfName ? <p className="mk-banner">{t('mercadito.behalf', { name: listing.behalfName })}</p> : null}
          </div>

          <aside className="mk-side">
            <div className="card">
              <h2 style={{ fontSize: '1.1rem', marginBottom: 6 }}>{t('mercadito.listing.seller')}</h2>
              <p className="mb0">
                <Link href={`/members/${listing.seller.yayId}`}>
                  <strong>{listing.seller.displayName}</strong>
                </Link>
              </p>
              <p className="muted">
                {t('mercadito.listing.member_since', { date: formatDate(listing.seller.memberSince, locale) })}
              </p>

              {own ? (
                <SellerControls listing={listing} t={t} locale={locale} feature={feature} renew={renew} />
              ) : !(OPEN_STATUSES as readonly string[]).includes(listing.status) ? null : !member ? (
                <Link className="btn btn-gold" href={loginHref(`/mercadito/${listing.id}`)} style={{ width: '100%' }}>
                  {t('mercadito.listing.sign_in_to_contact')}
                </Link>
              ) : listing.seller.whatsappE164 ? (
                <>
                  <a
                    data-trade-contact="" className="btn mk-wa"
                    style={{ width: '100%' }}
                    href={whatsappLink(
                      listing.seller.whatsappE164,
                      t('mercadito.listing.contact_message', { title: listing.title, url: listingUrl }),
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t('mercadito.listing.contact')}
                  </a>
                  {listing.seller.phoneVerified ? (
                    <p className="mk-verified" style={{ fontSize: '0.85rem', marginTop: 8 }}>
                      <span aria-hidden="true">✓</span> {t('mercadito.listing.phone_verified')}
                    </p>
                  ) : (
                    <p className="muted" style={{ fontSize: '0.85rem', marginTop: 8 }}>
                      {t('mercadito.listing.phone_unverified')}
                    </p>
                  )}
                </>
              ) : (
                <p className="muted">{t('mercadito.listing.no_phone')}</p>
              )}
              {(OPEN_STATUSES as readonly string[]).includes(listing.status) ? (
                <ShareOnWhatsApp className="wa-share-wide" label={own ? t('share.own_listing') : t('share.whatsapp')} text={t('share.listing', { title: listing.title, url: listingUrl })} />
              ) : null}
            </div>

            {shield ? <TrustShieldCard shield={shield} t={t} /> : null}

            <div className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: 8 }}>{t('mercadito.safety.title')}</h2>
              <ul className="list-check">
                <li>{t('mercadito.safety.one')}</li>
                <li>{t('mercadito.safety.two')}</li>
                <li>{t('mercadito.safety.three')}</li>
                <li>{t('mercadito.safety.four')}</li>
              </ul>
            </div>

            {member && !own && listing.status !== 'removed' ? (
              query.reported ? (
                <p className="mk-banner" role="status">
                  {t('mercadito.report.done', { code: query.reported.slice(0, 16) })}
                </p>
              ) : (
                <details className="card">
                  <summary style={{ cursor: 'pointer', fontWeight: 700 }}>{t('mercadito.report.title')}</summary>
                  {query.report === 'limited' ? (
                    <p className="mk-error mt">{t('mercadito.report.limited')}</p>
                  ) : null}
                  <form action={reportListingAction} className="mk-form" style={{ marginTop: 14 }}>
                    <input type="hidden" name="listingId" value={listing.id} />
                    <label>
                      {t('mercadito.report.category')}
                      <select name="category" required defaultValue="">
                        <option value="" disabled>
                          {t('mercadito.form.choose')}
                        </option>
                        {LISTING_REPORT_CATEGORIES.map((key) => (
                          <option key={key} value={key}>
                            {t(`mercadito.report.category.${key}` as MessageKey)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t('mercadito.report.details')}
                      <textarea name="details" maxLength={2000} style={{ minHeight: 100 }} />
                    </label>
                    <button className="btn btn-line" type="submit">
                      {t('mercadito.report.submit')}
                    </button>
                  </form>
                </details>
              )
            ) : null}
          </aside>
        </div>

        {similar.length > 0 ? (
          <section className="mk-similar">
            <h2 className="h-md" style={{ fontSize: '1.4rem' }}>
              {t('mercadito.listing.similar')}
            </h2>
            <div className="mk-grid">
              {similar.map((card) => (
                <ListingCard key={card.id} listing={card} t={t} locale={locale} showStatus={card.status !== 'published'} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </SiteShell>
  );
}

type FeatureOffer = { cost: number | null; balance: number; days: number; outcome: string | null };
type RenewOffer = { cost: number | null; balance: number; nextAt: Date; hours: number; outcome: string | null };

function SellerControls({
  listing,
  t,
  locale,
  feature,
  renew,
}: {
  listing: ListingDetail;
  t: Parameters<typeof TrustShieldCard>[0]['t'];
  locale: string;
  feature: FeatureOffer | null;
  renew: RenewOffer | null;
}) {
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <p className="mk-banner mb0">{t('mercadito.listing.own')}</p>
      {listing.status === 'published' && renew && renew.cost !== null ? (
        <RenewCard listing={listing} t={t} locale={locale} renew={renew as RenewOffer & { cost: number }} />
      ) : null}
      {listing.status === 'published' && feature && feature.cost !== null ? (
        <FeatureCard listing={listing} t={t} locale={locale} feature={feature as FeatureOffer & { cost: number }} />
      ) : null}
      {(OPEN_STATUSES as readonly string[]).includes(listing.status) ? (
        <>
          <Link className="btn btn-gold" href={`/mercadito/${listing.id}/edit`}>
            {t('mercadito.listing.edit')}
          </Link>
          <form action={reserveListingAction}>
            <input type="hidden" name="listingId" value={listing.id} />
            <input type="hidden" name="reserved" value={listing.status === 'reserved' ? '0' : '1'} />
            <button className="btn btn-line" type="submit" style={{ width: '100%' }}>
              {t(listing.status === 'reserved' ? 'mercadito.listing.unreserve' : 'mercadito.listing.reserve')}
            </button>
          </form>
          <form action={closeListingAction}>
            <input type="hidden" name="listingId" value={listing.id} />
            <input type="hidden" name="outcome" value="sold" />
            <button className="btn btn-line" type="submit" style={{ width: '100%' }}>
              {t('mercadito.listing.mark_sold')}
            </button>
          </form>
          <form action={closeListingAction}>
            <input type="hidden" name="listingId" value={listing.id} />
            <input type="hidden" name="outcome" value="withdrawn" />
            <button className="btn btn-line" type="submit" style={{ width: '100%' }}>
              {t('mercadito.listing.withdraw')}
            </button>
          </form>
        </>
      ) : null}
    </div>
  );
}

/**
 * "Renovar": back to the top of the newest, for a token, at most once per
 * cooldown. The price, the balance and the next time it is allowed are shown
 * before the button; a seller without tokens sees the free way to get them.
 */
function RenewCard({
  listing,
  t,
  locale,
  renew,
}: {
  listing: ListingDetail;
  t: Parameters<typeof TrustShieldCard>[0]['t'];
  locale: string;
  renew: RenewOffer & { cost: number };
}) {
  const ready = renew.nextAt.getTime() <= Date.now();
  const enough = renew.balance >= renew.cost;
  return (
    <div className="mk-feature" id="renovar">
      <p className="mk-feature-h">{t('mercadito.renew.title')}</p>
      <p className="hint muted mb0">{t('mercadito.renew.body', { hours: renew.hours })}</p>
      {renew.outcome === 'ok' ? <p className="mk-banner mb0" role="status">{t('mercadito.renew.done')}</p> : null}
      {renew.outcome === 'tokens' ? <p className="mk-error mb0" role="alert">{t('mercadito.feature.no_tokens')}</p> : null}
      {renew.outcome === 'soon' ? <p className="mk-error mb0" role="alert">{t('mercadito.renew.soon', { date: formatDate(renew.nextAt, locale) })}</p> : null}
      {renew.outcome === 'failed' ? <p className="mk-error mb0" role="alert">{t('mercadito.renew.failed')}</p> : null}
      {!ready ? (
        <p className="hint mb0">{t('mercadito.renew.next', { date: formatDate(renew.nextAt, locale) })}</p>
      ) : enough ? (
        <form action={renewListingAction}>
          <input type="hidden" name="listingId" value={listing.id} />
          <input type="hidden" name="purchaseId" value={randomUUID()} />
          <button className="btn btn-line" type="submit" style={{ width: '100%' }}>
            {t('mercadito.renew.buy', { cost: renew.cost })}
          </button>
        </form>
      ) : (
        <div style={{ display: 'grid', gap: 8 }}>
          <p className="hint mb0">{t('mercadito.renew.balance', { balance: renew.balance, cost: renew.cost })}</p>
          <Link className="btn btn-line" href="/account/invite">
            {t('mercadito.feature.invite')}
          </Link>
        </div>
      )}
    </div>
  );
}

/**
 * "Destacar": a week at the top, always labelled. Shown with its price and
 * the seller's balance up front, and a way to get tokens free (inviting
 * friends) next to the way to buy them.
 */
function FeatureCard({
  listing,
  t,
  locale,
  feature,
}: {
  listing: ListingDetail;
  t: Parameters<typeof TrustShieldCard>[0]['t'];
  locale: string;
  feature: FeatureOffer & { cost: number };
}) {
  const enough = feature.balance >= feature.cost;
  return (
    <div className="mk-feature" id="destacar">
      <p className="mk-feature-h">
        {listing.featured ? <span className="mk-featured-tag">{t('mercadito.feature.tag')}</span> : null}
        {listing.featured && listing.featuredUntil
          ? t('mercadito.feature.active', { date: formatDate(listing.featuredUntil, locale) })
          : t('mercadito.feature.title')}
      </p>
      <p className="hint muted mb0">{t('mercadito.feature.body', { days: feature.days })}</p>
      {feature.outcome === 'ok' ? <p className="mk-banner mb0" role="status">{t('mercadito.feature.done')}</p> : null}
      {feature.outcome === 'tokens' ? <p className="mk-error mb0" role="alert">{t('mercadito.feature.no_tokens')}</p> : null}
      {feature.outcome === 'failed' ? <p className="mk-error mb0" role="alert">{t('mercadito.feature.failed')}</p> : null}
      {enough ? (
        <form action={featureListingAction}>
          <input type="hidden" name="listingId" value={listing.id} />
          <input type="hidden" name="purchaseId" value={randomUUID()} />
          <button className="btn btn-gold" type="submit" style={{ width: '100%' }}>
            {t(listing.featured ? 'mercadito.feature.extend' : 'mercadito.feature.buy', { cost: feature.cost, days: feature.days })}
          </button>
        </form>
      ) : (
        <div style={{ display: 'grid', gap: 8 }}>
          <p className="hint mb0">{t('mercadito.feature.balance', { balance: feature.balance, cost: feature.cost })}</p>
          <Link className="btn btn-gold" href="/account/invite">
            {t('mercadito.feature.invite')}
          </Link>
          <Link className="btn btn-line" href="/account/tokens#paquetes">
            {t('mercadito.feature.get_tokens')}
          </Link>
        </div>
      )}
    </div>
  );
}
