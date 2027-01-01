import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/server/db/client';
import type { MessageKey } from '@/i18n';
import { SPECIES } from '@/config/animals';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { LostCard } from '@/ui/animals/lost-card';
import { listLostFound, myLostFound } from '@/server/domains/animals/lost-found';
import { PlacePicker } from '@/ui/components/place-picker';
import { placePickerLabels } from '@/ui/components/place-labels';
import { ANY_PLACE, browsePlace, widenWhenEmpty } from '@/server/place-choice';
import { WidenedNote } from '@/ui/site/widened-note';
import { loginHref } from '@/server/auth/return-path';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('search.lost.title'), description: t('search.lost.description') };
}

/** Lost and found. Public: a post nobody sees brings nobody home. */
export default async function LostFoundPage({ searchParams }: { searchParams: Promise<{ kind?: string; species?: string; place?: string; page?: string; deleted?: string }> }) {
  const query = await searchParams;
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  const { code: place, link: placeLink } = await browsePlace(query.place, locale);
  const kind = query.kind === 'lost' || query.kind === 'found' ? query.kind : undefined;
  const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);
  const [{ result: posts, chosen, widenedTo }, mine] = await Promise.all([
    widenWhenEmpty(place, page, locale, (code) => listLostFound(db(), { locale, kind, species: query.species, placeCode: code, page })),
    userId ? myLostFound(db(), { userId, locale }) : Promise.resolve([]),
  ]);
  const href = (next: { kind?: string; page?: number }) => {
    const search = new URLSearchParams();
    if (next.kind) search.set('kind', next.kind);
    if (query.species) search.set('species', query.species);
    if (placeLink) search.set('place', placeLink);
    if (next.page && next.page > 1) search.set('page', String(next.page));
    const text = search.toString();
    return text ? `/animals/lost?${text}` : '/animals/lost';
  };

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="animals" tone="animals">
      <div className="wrap" style={{ padding: '28px var(--gutter) 56px' }}>
        <p>
          <Link href="/animals">← {t('animals.back')}</Link>
        </p>
        <p className="eyebrow">{c.districts.animals.name}</p>
        <h1 className="h-md">{t('animals.lost.title')}</h1>
        {query.deleted ? <p className="mk-banner" role="status">{t('animals.mine.deleted')}</p> : null}
        <p className="lead">{t('animals.lost.lead')}</p>
        <div className="btn-row">
          <Link className="btn btn-gold" href={member ? '/animals/lost/new?kind=lost' : loginHref('/animals/lost/new?kind=lost')}>
            {t('animals.lost.post_lost')}
          </Link>
          <Link className="btn btn-line" href={member ? '/animals/lost/new?kind=found' : loginHref('/animals/lost/new?kind=found')}>
            {t('animals.lost.post_found')}
          </Link>
        </div>
        <p className="an-warning">{t('animals.lost.ransom_warning')}</p>
        <p>{t('search.lost.help')}</p>
        <p><Link href="/animals/about">{t('search.about.animals.title')}</Link> · <Link href="/cine/animales">{t('cinema.animales.title')}</Link></p>

        {mine.length > 0 ? (
          <section className="sc-section">
            <h2 className="sc-h">{t('animals.lost.mine')}</h2>
            <div className="an-grid">
              {mine.map((post) => (
                <LostCard key={post.id} post={post} t={t} locale={locale} />
              ))}
            </div>
          </section>
        ) : null}

        <section className="sc-section">
          <nav className="cm-tabs" aria-label={t('animals.lost.title')}>
            <Link href={href({})} aria-current={kind ? undefined : 'true'}>
              {t('community.square.all')}
            </Link>
            <Link href={href({ kind: 'lost' })} aria-current={kind === 'lost' ? 'true' : undefined}>
              {t('animals.lost.kind.lost')}
            </Link>
            <Link href={href({ kind: 'found' })} aria-current={kind === 'found' ? 'true' : undefined}>
              {t('animals.lost.kind.found')}
            </Link>
          </nav>
          <form className="sc-filter" action="/animals/lost">
            {kind ? <input type="hidden" name="kind" value={kind} /> : null}
            <label>
              <span className="sr-only">{t('animals.form.species')}</span>
              <select name="species" defaultValue={query.species ?? ''}>
                <option value="">{t('animals.filter.any_species')}</option>
                {SPECIES.map((value) => (
                  <option key={value} value={value}>
                    {t(`animals.species.${value}` as MessageKey)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">{t('animals.form.location')}</span>
              <PlacePicker name="place" value="code" labels={placePickerLabels(t, { any: true })} initial={placeLink} anyValue={ANY_PLACE} />
            </label>
            <button className="btn btn-line" type="submit">
              {t('sanctuary.churches.filter')}
            </button>
          </form>
          <WidenedNote t={t} chosen={chosen} widenedTo={widenedTo} />
          {posts.items.length === 0 ? (
            <div className="sc-empty">
              <p>{t('animals.lost.empty')}</p>
            </div>
          ) : (
            <div className="an-grid">
              {posts.items.map((post) => (
                <LostCard key={post.id} post={post} t={t} locale={locale} />
              ))}
            </div>
          )}
          {posts.page > 1 || posts.hasMore ? (
            <nav className="mk-pager">
              {posts.page > 1 ? (
                <Link className="btn btn-line" href={href({ kind, page: posts.page - 1 })}>
                  {t('mercadito.browse.previous')}
                </Link>
              ) : null}
              {posts.hasMore ? (
                <Link className="btn btn-line" href={href({ kind, page: posts.page + 1 })}>
                  {t('mercadito.browse.next')}
                </Link>
              ) : null}
            </nav>
          ) : null}
        </section>
      </div>
    </SiteShell>
  );
}
