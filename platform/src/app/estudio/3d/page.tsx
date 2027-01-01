import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { randomUUID } from 'node:crypto';
import { SET_KEYS } from '@/config/studio-3d';
import type { MessageKey } from '@/i18n';
import { getTranslator } from '@/i18n/server';
import { say, studioWords } from '@/i18n/studio-3d';
import { currentSession } from '@/server/auth/context';
import { loginHref } from '@/server/auth/return-path';
import { db } from '@/server/db/client';
import { OPEN_STATUSES } from '@/server/domains/mercadito/rules';
import { sellerListings } from '@/server/domains/mercadito/service';
import { passesReady } from '@/server/domains/studio-3d/billing';
import { studioAccess } from '@/server/domains/studio-3d/pass';
import { fromStoreApp } from '@/server/store-visit';
import { Studio } from '@/ui/estudio3d/studio';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { Press } from '../client';
import { keepPass, takePass } from './actions';
import './estudio3d.css';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const words = studioWords(locale);
  return { title: words.title, description: words.about, alternates: await publicAlternates('/estudio/3d') };
}

/** An i18n key as our own redirect writes it. Matches "studio3d.error.already"; rejects "<b>". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Ba-z0-9_.%5D%7B3%2C60%7D%24 */
const KEY = /^[a-z0-9_.]{3,60}$/;
type Query = Partial<Record<'error' | 'purchase', string>>;

/** Yavaya's own 3D studio, for everybody (docs/STUDIO-3D.md): its door, and for whoever has a pass, the studio. */
export default async function Studio3DPage({ searchParams }: { searchParams: Promise<Query> }) {
  const session = await currentSession();
  const [{ c, t, locale, language, theme, member }, query, access] = await Promise.all([siteContext(), searchParams, studioAccess(db(), session ? { userId: session.user.userId, status: session.user.status } : null)]);
  const words = studioWords(locale);
  const { door, back, pass } = words;
  const day = (date: Date) => new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(date);
  const returned = query.purchase && query.purchase in back ? back[query.purchase as keyof typeof back] : null;
  const refused = query.error && KEY.test(query.error) ? t(query.error as MessageKey) : null;
  const notes = (
    <>
      {returned ? <p className="e3-said" role="status">{returned}</p> : null}
      {refused ? <p className="e3-said" data-bad role="alert">{refused}</p> : null}
    </>
  );

  if (access.kind !== 'none') {
    const own = (await sellerListings(db(), session!.user.userId, locale)).filter((one) => (OPEN_STATUSES as readonly string[]).includes(one.status) && one.coverMediaId);
    const listings = own.slice(0, 60).map((one) => ({ id: one.id, title: one.title, price: one.priceMinor === null ? '' : formatLocalPrice(one.priceMinor, one.currencyCode, locale), cover: `/media/${one.coverMediaId}` }));
    return (
      <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
        <div className="wrap e3-page">
          <h1 className="e3-title">{words.title}</h1>
          {notes}
          <Studio words={{ sets: words.sets, tints: words.tints, shapes: words.shapes, tunes: words.tunes, ui: words.ui }} listings={listings} />
          <section className="e3-pass">
            <h2>{pass.title}</h2>
            {access.kind === 'house' ? (
              <p>{pass.house}</p>
            ) : (
              <>
                <p>{say(access.pass.canceling ? pass.ends : pass.until, { date: day(access.pass.periodEnd) })}</p>
                <form action={keepPass}>
                  <input type="hidden" name="renew" value={access.pass.canceling ? 'yes' : 'no'} />
                  <Press>{access.pass.canceling ? pass.resume : pass.stop}</Press>
                </form>
              </>
            )}
          </section>
        </div>
      </SiteShell>
    );
  }

  const store = await fromStoreApp();
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <div className="wrap e3-page">
        {notes}
        <section className="e3-door">
          <video className="e3-sample" src="/estudio/muestra.mp4" poster="/estudio/muestra.webp" width={1080} height={1920} muted loop autoPlay playsInline preload="metadata" aria-label={door.sample} />
          <div className="e3-words">
            <h1>{door.heading}</h1>
            <p className="e3-lead">{door.lead}</p>
            <p className="e3-price"><b>{door.price}</b> {door.month}</p>
            {store ? (
              <p>{door.store}</p>
            ) : !passesReady() ? (
              <p>{door.soon}</p>
            ) : session ? (
              <form action={takePass}>
                <input type="hidden" name="attempt" value={randomUUID()} />
                <Press gold>{door.take}</Press>
              </form>
            ) : (
              <a className="btn btn-gold" href={loginHref('/estudio/3d')}>{door.enter}</a>
            )}
            <p className="e3-small">{door.stop}</p>
            <p><a className="gv-link" href="/cine/estudio">{t('cinema.watch')}</a></p>
          </div>
        </section>

        <section className="e3-shown">
          <h2>{door.sets}</h2>
          <ul>
            {SET_KEYS.map((key) => (
              <li key={key}>
                {/* eslint-disable-next-line @next/next/no-img-element -- Ours, already sized. */}
                <img src={`/estudio/${key}.webp`} alt="" width={432} height={576} loading="lazy" />
                <b>{words.sets[key].name}</b>
                <span>{words.sets[key].line}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="e3-gets">
          <h2>{door.gets}</h2>
          <ul>{door.list.map((line) => <li key={line}>{line}</li>)}</ul>
          <p>{door.privacy}</p>
          <p className="e3-small">{door.needs}</p>
          <p className="e3-small">{door.terms} <a href="/terms">{c.nav.terms ?? 'yavaya.lat/terms'}</a></p>
        </section>
      </div>
    </SiteShell>
  );
}
