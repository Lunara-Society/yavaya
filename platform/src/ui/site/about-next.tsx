import Link from 'next/link';
import { cinemaPath, cinemaFilm, type CinemaGuide } from '@/config/cinema';
import type { Translator } from '@/i18n';

/** Useful, localized next steps on informational pages, with ordinary crawlable links. */
export function AboutNext({ film, t }: { film: CinemaGuide; t: Translator }) {
  return <section className="section">
    <div className="wrap">
      <h2>{t('search.about.next')}</h2>
      <p>{t('search.about.next_description')}</p>
      <div className="btn-row">
        <Link className="btn btn-gold" href={cinemaFilm(film).district}>{t('cinema.open_district')}</Link>
        <Link className="btn btn-line" href={cinemaPath(film)}>{t(`cinema.${film}.title`)}</Link>
        <Link className="btn btn-line" href="/cine">{t('cinema.all_films')}</Link>
      </div>
    </div>
  </section>;
}
