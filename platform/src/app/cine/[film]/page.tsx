import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CINEMA_KEYS, cinemaFilm, cinemaPath, isCinemaGuide, isCinemaKey } from '@/config/cinema';
import { siteUrl } from '@/server/seo';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { GuidePlayer } from '@/ui/site/guide-video';
import { JsonLd } from '@/ui/site/json-ld';

type Props = { params: Promise<{ film: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { film } = await params;
  if (!isCinemaKey(film)) notFound();
  const { t } = await siteContext();
  const title = t(`cinema.${film}.title`);
  const description = t(`cinema.${film}.description`);
  return { title, description, openGraph: { title, description, images: [cinemaFilm(film).poster] },
    twitter: { card: 'summary_large_image', title, description, images: [cinemaFilm(film).poster] } };
}

export default async function WatchPage({ params }: Props) {
  const { film } = await params;
  if (!isCinemaKey(film)) notFound();
  const { c, t, locale, language, theme, member } = await siteContext();
  const asset = cinemaFilm(film);
  const title = t(`cinema.${film}.title`);
  const description = t(`cinema.${film}.description`);
  const base = siteUrl();
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="guide">
      <section className="wrap gv-page" style={{maxWidth: 1000}}>
        <p className="eyebrow"><Link href="/cine">{t('cinema.title')}</Link></p>
        <h1>{title}</h1>
        <JsonLd data={{
          '@context': 'https://schema.org', '@type': 'VideoObject', name: title, description,
          thumbnailUrl: [base + asset.poster], uploadDate: asset.published, duration: asset.duration,
          contentUrl: base + asset.content, url: base + cinemaPath(film),
          ...(isCinemaGuide(film) ? { inLanguage: 'es' } : {}),
        }} />
        {isCinemaGuide(film)
          ? <GuidePlayer guideKey={film} t={t} locale={locale} eagerPoster />
          : <video controls playsInline preload="metadata" poster={asset.poster} src={asset.content}
              aria-label={title} style={{display:'block', width:'100%', maxHeight:'70vh', background:'#090909', objectFit:'contain'}} />}
        <p className="lead" style={{marginTop: 20}}>{description}</p>
        {isCinemaGuide(film) ? <p className="muted gv-note">{t('guide.spoken')} {t('guide.illustrative')}</p> : null}
        <div className="btn-row">
          <Link className="btn btn-gold" href={asset.district}>{t('cinema.open_district')}</Link>
          <Link className="btn btn-line" href="/cine">{t('cinema.all_films')}</Link>
        </div>
        <h2 className="gv-section-h">{t('cinema.more')}</h2>
        <ul className="gv-grid">
          {CINEMA_KEYS.filter(key => key !== film).map(key => <li key={key}><Link className="gv-card" href={cinemaPath(key)}>
            <img src={cinemaFilm(key).poster} alt="" width={640} height={360} loading="lazy" />
            <span className="gv-card-t">{t(`cinema.${key}.title`)}</span>
          </Link></li>)}
        </ul>
      </section>
    </SiteShell>
  );
}
