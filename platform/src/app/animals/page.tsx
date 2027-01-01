import type { Metadata } from 'next';
import { districtPreview } from '@/ui/site/share-meta';
import Link from 'next/link';
import { db } from '@/server/db/client';
import type { MessageKey } from '@/i18n';
import { SIZES, SPECIES } from '@/config/animals';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { GuideVideo } from '@/ui/site/guide-video';
import { DistrictScene } from '@/ui/site/art';
import { Icon } from '@/ui/site/icons';
import { AnimalCard } from '@/ui/animals/parts';
import { getCertificate, getRescuer, listAnimals } from '@/server/domains/animals/service';
import { PlacePicker } from '@/ui/components/place-picker';
import { placePickerLabels } from '@/ui/components/place-labels';
import { Rotulo } from '@/ui/site/rotulo';
import { ANY_PLACE, browsePlace, widenWhenEmpty } from '@/server/place-choice';
import { WidenedNote } from '@/ui/site/widened-note';
import { loginHref } from '@/server/auth/return-path';
import { DistrictWorld } from '@/ui/first-light/district-world';
import { isFrontPage } from '@/ui/site/front-page';
import { lookEnabled } from '@/server/domains/platform/looks';
import { FirstBlock } from '@/ui/site/first-block';
import { RoxiPhotoButton } from '@/ui/roxi/photo-button';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { c } = await siteContext();
  return districtPreview('animals', c.districts.animals.name, c.pages.animals.description);
}

/**
 * Animales. Three doors, in the order that matters: learn, adopt, rescue.
 * The animals are public — the more people see them, the sooner they go
 * home — but adopting one takes the certificate and an application.
 */
export default async function AnimalsHome({ searchParams }: { searchParams: Promise<{ species?: string; size?: string; place?: string; page?: string }> }) {
  const query = await searchParams;
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  const { code: place, link: placeLink } = await browsePlace(query.place, locale);
  const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);
  const [{ result: animals, chosen, widenedTo }, certificate, rescuer, focus] = await Promise.all([
    widenWhenEmpty(place, page, locale, (code) => listAnimals(db(), { locale, species: query.species, size: query.size, placeCode: code, page })),
    userId ? getCertificate(db(), userId) : Promise.resolve(null),
    userId ? getRescuer(db(), userId) : Promise.resolve(null),
    lookEnabled(db(), 'focus'),
  ]);
  const href = (to: number) => {
    const search = new URLSearchParams();
    if (query.species) search.set('species', query.species);
    if (query.size) search.set('size', query.size);
    if (placeLink) search.set('place', placeLink);
    if (to > 1) search.set('page', String(to));
    const text = search.toString();
    return text ? `/animals?${text}` : '/animals';
  };

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="animals" tone="animals">
      <DistrictWorld id="animals" show={isFrontPage(query)} />
      {/* Animales' own shape: a gallery. The photograph is the first thing,
          framed like a print, because here a face is what finds a home; the
          way to adopt reads as a path, one step after the other; and the
          animals themselves fill the page in large frames. */}
      <section className="an-hero">
        <Rotulo id="animals" className="barrio-sign" />
        <div className="wrap an-hero-in">
          <figure className="an-hero-photo">
            <DistrictScene id="animals" priority sizes="(min-width: 900px) 46vw, 100vw" />
          </figure>
          <div className="an-hero-text">
            <p className="eyebrow">{c.districts.animals.name}</p>
            <h1>{t('animals.home.title')}</h1>
            <p className="lead">{t('animals.home.lead')}</p>
            <div className="btn-row">
              <a className="btn btn-gold" href="#adopt">
                {t('animals.home.looking')}
              </a>
              <Link className="btn btn-line" href="/animals/lost">
                {t('animals.lost.title')}
              </Link>
              {/* A lost or found animal, reported with a photo: Roxi prepares the notice with it; without her, the form. */}
              {focus ? <RoxiPhotoButton className="btn btn-line" label={t('roxi.photo.lost_label')} caption={t('roxi.photo.lost_caption')} selling={false} fallbackHref={member ? '/animals/lost/new' : loginHref('/animals/lost/new')} /> : null}
            </div>
          </div>
        </div>
      </section>

      <div className="wrap" style={{ paddingBottom: 56 }}>
        <div className="an-doors an-path">
          <Link className="an-door" href="/animals/learn">
            <span className="an-door-icon" aria-hidden="true">
              <Icon name="book" />
            </span>
            <strong>1 · {t('animals.home.learn')}</strong>
            <span>{certificate ? t('animals.home.learn_done') : t('animals.home.learn_text')}</span>
          </Link>
          <a className="an-door" href="#adopt">
            <span className="an-door-icon" aria-hidden="true">
              <Icon name="heart" />
            </span>
            <strong>2 · {t('animals.home.adopt')}</strong>
            <span>{t('animals.home.adopt_text')}</span>
          </a>
          <Link className="an-door" href={member ? '/animals/rescuer' : loginHref('/animals/rescuer')}>
            <span className="an-door-icon" aria-hidden="true">
              <Icon name="hands" />
            </span>
            <strong>3 · {t('animals.home.rescue')}</strong>
            <span>{rescuer ? t(`animals.rescuer.status.${rescuer.status}` as MessageKey) : t('animals.home.rescue_text')}</span>
          </Link>
          <Link className="an-door an-door-lost" href="/animals/lost">
            <span className="an-door-icon" aria-hidden="true">
              <Icon name="map" />
            </span>
            <strong>{t('animals.lost.title')}</strong>
            <span>{t('animals.home.lost_text')}</span>
          </Link>
        </div>
        {member ? (
          <p className="center">
            <Link href="/animals/mine">{t('animals.mine.title')}</Link>
          </p>
        ) : null}

        <section id="adopt" className="sc-section">
          <h2 className="sc-h">{t('animals.home.looking')}</h2>
          <form className="sc-filter" action="/animals">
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
              <span className="sr-only">{t('animals.form.size')}</span>
              <select name="size" defaultValue={query.size ?? ''}>
                <option value="">{t('animals.filter.any_size')}</option>
                {SIZES.map((value) => (
                  <option key={value} value={value}>
                    {t(`animals.size.${value}` as MessageKey)}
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
          {animals.items.length === 0 && focus && !query.species && !query.size ? (
            // Nothing up for adoption anywhere yet: one "be the first" block (docs/DISTRICT-FOCUS.md).
            <FirstBlock
              t={t}
              title={t('first.animals.title')}
              text={t('first.animals.text')}
              example={{ icon: 'animals', title: t('first.animals.example_title'), lines: [t('first.animals.example_1'), t('first.animals.example_2'), t('first.animals.example_3')] }}
              actions={
                <Link className="btn btn-gold" href={member ? '/animals/rescuer' : loginHref('/animals/rescuer')}>
                  {t('animals.rescuer.apply')}
                </Link>
              }
            />
          ) : animals.items.length === 0 ? (
            <div className="sc-empty an-empty">
              <span className="an-empty-icon" aria-hidden="true">
                <Icon name="heart" />
              </span>
              <p>{t('animals.home.empty')}</p>
              <Link className="btn btn-line" href={member ? '/animals/rescuer' : loginHref('/animals/rescuer')}>
                {t('animals.home.rescue')}
              </Link>
            </div>
          ) : (
            <div className="an-grid an-gallery">
              {animals.items.map((animal) => (
                <AnimalCard key={animal.id} animal={animal} t={t} />
              ))}
            </div>
          )}
          {animals.page > 1 || animals.hasMore ? (
            <nav className="mk-pager">
              {animals.page > 1 ? (
                <Link className="btn btn-line" href={href(animals.page - 1)}>
                  {t('mercadito.browse.previous')}
                </Link>
              ) : null}
              {animals.hasMore ? (
                <Link className="btn btn-line" href={href(animals.page + 1)}>
                  {t('mercadito.browse.next')}
                </Link>
              ) : null}
            </nav>
          ) : null}
        </section>

        <section className="card an-report-abuse">
          <h2 className="sc-h-sm">{t('animals.abuse.title')}</h2>
          <p className="mb0">{t('animals.abuse.text')}</p>
        </section>
        <div className="gv-end">
          <GuideVideo guideKey="animales" title={t('guide.watch_title', { name: c.nav.animals })} t={t} locale={locale} />
        </div>
        <p className="center mt">
          <Link href="/animals/about">{t('animals.home.how')}</Link>
        </p>
      </div>
    </SiteShell>
  );
}
