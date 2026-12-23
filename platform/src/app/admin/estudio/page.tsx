import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { filmStudioEs } from '@/i18n/dictionaries/film-studio';
import type { MessageKey } from '@/i18n';
import { FILM_STUDIO_RULES } from '@/config/business-rules';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { db } from '@/server/db/client';
import { isFounder } from '@/server/domains/film-studio/access';
import { library } from '@/server/domains/film-studio/library';
import { films } from '@/server/domains/film-studio/service';
import { shownAsset, shownFilm } from '@/app/api/estudio/shared';
import { FilmStudio } from '@/ui/film-studio/studio';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import './estudio.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false } };

/** Yavaya Studio (docs/FILM-STUDIO.md): for the founder's account only. For anybody else this page does not exist. */
export default async function FilmStudioPage() {
  const { c, t, language, theme, member, userId } = await siteContext();
  if (!userId) redirect(await signInPath());
  const session = await currentSession();
  if (!(await isFounder(db(), session ? { userId: session.user.userId, status: session.user.status } : null))) notFound();
  const [assets, history] = await Promise.all([library(db(), userId), films(db(), userId)]);
  const words = Object.fromEntries([...Object.keys(filmStudioEs).filter((key) => key.startsWith('film.')), 'error.unexpected', 'error.not_found', 'error.forbidden', 'error.integration_unconfigured'].map((key) => [key, t(key as MessageKey)]));
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <div className="wrap fs">
        <p>
          <Link href="/admin">← {t('nav.panel')}</Link> · <Link href="/estudio">{t('ads.title')}</Link>
        </p>
        <h1>{t('film.title')}</h1>
        <p className="muted">{t('film.lead')}</p>
        <FilmStudio words={words} assets={assets.map(shownAsset)} films={history.map(shownFilm)} pageSize={FILM_STUDIO_RULES.historyPageSize} />
      </div>
    </SiteShell>
  );
}
