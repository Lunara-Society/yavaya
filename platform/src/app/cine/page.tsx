import type { Metadata } from 'next';
import Link from 'next/link';
import { CINEMA_KEYS, cinemaFilm, cinemaPath } from '@/config/cinema';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('cinema.title'), description: t('cinema.description') };
}
export default async function CinemaPage() {
  const { c, t, language, theme, member } = await siteContext();
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="guide">
      <section className="wrap gv-page">
        <h1>{t('cinema.title')}</h1>
        <p className="lead">{t('cinema.description')}</p>
        <ul className="gv-grid">
          {CINEMA_KEYS.map(key => (
            <li key={key}><Link href={cinemaPath(key)} className="gv-card">
              <img src={cinemaFilm(key).poster} alt="" loading="lazy" decoding="async" width={640} height={360} />
              <span className="gv-card-t">{t(`cinema.${key}.title`)}</span>
              <span className="muted">{t(`cinema.${key}.description`)}</span>
            </Link></li>
          ))}
        </ul>
        <Link className="btn btn-line" href="/guia">{t('guide.full_link')}</Link>
      </section>
    </SiteShell>
  );
}
