import type { Metadata } from 'next';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import Link from 'next/link';
import type { MessageKey } from '@/i18n';
import { DistrictsBody, DistrictsLayer } from '@/ui/site/pages';
import { PageHero } from '@/ui/site/blocks';
import { AllPlaces } from '@/ui/ciudad/home';
import { byNight, cityHere, plazaOn } from '@/ui/plaza/look';
import { Block } from '@/ui/plaza/street';
import { BOARD_DISTRICTS, BOARD_DISTRICT_KEYS } from '@/config/boards';
import '../boards.css';

export async function generateMetadata(): Promise<Metadata> {
  const { c } = await siteContext();
  return { title: c.pages.districts.title, description: c.pages.districts.description };
}

export default async function Page() {
  const { c, t, language, theme, member } = await siteContext();
  const p = c.pages.districts;
  // "La plaza" (docs/LOOK.md): the whole street at once, instead of a card with a photograph for each; by night, the places of the city.
  if (await plazaOn()) {
    return (
      <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="districts">
        <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} />
        {(await cityHere()) ? <div className="wrap cy-places-page"><AllPlaces t={t} pulse={null} /></div> : <Block t={t} night={await byNight()} />}
        <DistrictsLayer c={c} />
      </SiteShell>
    );
  }
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="districts">
      <DistrictsBody
        c={c}
        more={
          <section className="section">
            <div className="wrap">
              <h2 className="h-md">{t('board.more.title')}</h2>
              <p className="lead">{t('board.more.lead')}</p>
              <ul className="bd-list bd-more">
                {BOARD_DISTRICT_KEYS.map((key) => (
                  <li key={key} data-more={key}>
                    <Link className="bd-post-link" href={`/${BOARD_DISTRICTS[key].slug}`}>
                      <strong className="bd-post-title">{t(`district.${key}.name` as MessageKey)}</strong>
                      <span className="bd-post-meta">{t(`district.${key}.tagline` as MessageKey)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        }
      />
    </SiteShell>
  );
}
