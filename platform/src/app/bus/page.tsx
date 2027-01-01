import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { serverEnv } from '@/config/env';
import { getTranslator } from '@/i18n/server';
import { busNetwork, routePage } from '@/server/domains/bus/data';
import { Finder } from '@/ui/bus/finder';
import { routeOf, routes } from '@/ui/bus/network';
import { Plate } from '@/ui/bus/plate';
import { AppShell } from '@/ui/components/app-shell';
import { sayFull } from '@/ui/plans/say';
import { shellContext } from '@/ui/shell-context';
import { busWords } from './words';
import './bus.css';

const PICTURE = { url: '/share/bus.jpg', width: 1200, height: 630 };
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  const [title, description] = [t('bus.title'), t('bus.description')];
  return { title, description, alternates: await publicAlternates('/bus'), openGraph: { title, description, url: '/bus', images: [PICTURE] }, twitter: { card: 'summary_large_image', title, description, images: [PICTURE.url] } };
}
export const dynamic = 'force-dynamic';

/** "¿Qué bus me lleva?" (docs/BUS.md). Nothing of who is looking goes in this page: a copy of it stays on the telephone for when there is no signal. */
export default async function BusPage() {
  const { t, locale, language, theme, member } = await shellContext();
  const network = busNetwork();
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="bus">
        <header><h1>{t('bus.title')}</h1><p>{t('bus.lead')}</p></header>
        <Finder words={busWords(t)} locale={locale} site={serverEnv().APP_URL} />
        <section className="bus-lines"><h2>{t('bus.all')}</h2><p>{t('bus.all_lead')}</p>
          <ul>{routes(network).map((ref) => { const [line] = routeOf(network, ref); return <li key={ref}><Link href={routePage(ref)} prefetch={false}><Plate route={ref} colour={line!.colour} /><span>{line!.from}<br />{line!.to}</span></Link></li>; })}</ul>
        </section>
        <p className="bus-small">{t('bus.about', { date: sayFull(network.date, locale) })} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">{t('bus.about_link')}</a></p>
      </article>
    </AppShell>
  );
}
