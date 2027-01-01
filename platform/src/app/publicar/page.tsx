import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { getTranslator } from '@/i18n/server';
import { Miniature } from '@/ui/ciudad/picture';
import { SIGN } from '@/ui/ciudad/places';
import { PUBLISH } from '@/ui/ciudad/publish';
import { houseOf } from '@/ui/plaza/houses';
import { cityHere } from '@/ui/plaza/look';
import { siteContext } from '@/ui/site/context';
import { Icon } from '@/ui/site/icons';
import { SiteShell } from '@/ui/site/site-shell';
import './publicar.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t('ciudad.publish.title'), description: t('ciudad.publish.description'), alternates: await publicAlternates('/publicar') };
}

/**
 * Where the button in the middle of the dock leads (docs/LOOK.md): what do you want to publish? Said as what it is ("a repair I
 * need") and not as the district it goes to, because whoever wants to sell a bicycle does not think of districts.
 */
export default async function PublishPage() {
  const [{ c, t, language, theme, member }, city] = await Promise.all([siteContext(), cityHere()]);
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <section className="section pub">
        <div className="wrap">
          <h1>{t('ciudad.publish.title')}</h1>
          <p className="lead">{t('ciudad.publish.lead')}</p>
          <ul className="pub-list">
            {PUBLISH.map(({ key, label, href, house }, i) => (
              <li key={key}>
                <Link href={href} prefetch={false}>
                  {city ? <Miniature house={house} small first={i < 6} /> : <i className="pub-sign" style={{ '--sign': houseOf(house)?.sign } as CSSProperties} aria-hidden="true"><Icon name={SIGN[house]} /></i>}
                  <span><strong>{t(label)}</strong><small>{t(houseOf(house)!.name)}</small></span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </SiteShell>
  );
}
