import type { Metadata } from 'next';
import Link from 'next/link';
import { CONNECT_RULES } from '@/config/business-rules';
import { API_PATH, CONNECT_PAGE, MCP_PATH } from '@/config/connect';
import type { MessageKey } from '@/i18n';
import { loginHref } from '@/server/auth/return-path';
import { db } from '@/server/db/client';
import { listKeys } from '@/server/domains/connect/keys';
import { listGrants } from '@/server/domains/connect/oauth';
import { isFounder } from '@/server/domains/film-studio/access';
import { siteUrl } from '@/server/seo';
import { Checks, PageHero } from '@/ui/site/blocks';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { endGrantAction, revokeKeyAction } from './actions';
import { Copyable, NewKey } from './client';
import './conecta.css';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('connect.title'), description: t('connect.lead') };
}

/** Where a member connects their own AI (docs/CONNECT.md), sees what is connected and ends it. */
export default async function ConnectPage() {
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  const [keys, grants, founder] = userId ? await Promise.all([listKeys(db(), userId), listGrants(db(), userId), isFounder(db(), { userId, status: 'active' })]) : [[], [], false];
  const day = (date: Date) => new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(date);
  const facts = (one: { createdAt: Date; lastUsedAt: Date | null; mine: boolean; studio: boolean }) => [t('connect.since', { date: day(one.createdAt) }), one.lastUsedAt ? t('connect.used', { date: day(one.lastUsedAt) }) : t('connect.unused'), ...(one.mine ? [t('connect.sees_mine')] : []), ...(one.studio ? [t('connect.studio.has')] : [])];
  const row = (id: string, name: string, about: string[], action: (form: FormData) => Promise<void>, end: string) => (
    <li key={id}>
      <span>
        <strong>{name}</strong>
        <br />
        <span className="muted">{about.join(' · ')}</span>
      </span>
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <button type="submit" className="btn" aria-label={`${end}: ${name}`}>
          {end}
        </button>
      </form>
    </li>
  );
  const steps = (one: 'claude' | 'chatgpt') => (
    <>
      <h2>{t(`connect.${one}.title`)}</h2>
      <ol className="cn-steps">
        {[1, 2, 3].map((step) => (
          <li key={step}>{t(`connect.${one}.${step}` as MessageKey)}</li>
        ))}
      </ol>
      <p className="muted">{t(`connect.${one}.note`)}</p>
    </>
  );
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <PageHero eyebrow={t('nav.member_area')} title={t('connect.title')} lead={t('connect.lead')} />
      <section className="section">
        <div className="wrap">
          <div className="prose">
            <h2>{t('connect.can.title')}</h2>
            <Checks items={[t('connect.can.search'), t('connect.can.price'), t('connect.can.mine'), t('connect.can.prepare'), ...(founder ? [t('connect.studio.can')] : [])]} />
            <h2>{t('connect.cannot.title')}</h2>
            <p>{t('connect.cannot')}</p>
            {userId ? null : (
              <p>
                <Link className="btn btn-gold" href={loginHref(CONNECT_PAGE)}>
                  {t('connect.signin')}
                </Link>
              </p>
            )}
            <Copyable text={`${siteUrl()}${MCP_PATH}`} label={t('connect.address')} copy={t('connect.copy')} copied={t('connect.copied')} />
            {steps('claude')}
            {steps('chatgpt')}
            {userId ? (
              <>
                <h2>{t('connect.mine.title')}</h2>
                {grants.length ? <ul className="cn-list">{grants.map((one) => row(one.id, t(`connect.host.${one.host}`), facts(one), endGrantAction, t('connect.end')))}</ul> : <p>{t('connect.mine.none')}</p>}
                <h2 id="claves">{t('connect.keys.title')}</h2>
                <p>{t('connect.keys.lead')}</p>
                {keys.length ? <ul className="cn-list">{keys.map((one) => row(one.id, one.name, [t('connect.keys.ending', { ending: one.ending }), ...facts(one)], revokeKeyAction, t('connect.keys.delete')))}</ul> : null}
                <NewKey nameMax={CONNECT_RULES.keyNameMax} words={{ name: t('connect.keys.name'), hint: t('connect.keys.name_hint'), mine: t('connect.keys.mine'), studio: founder ? t('connect.studio.allow') : undefined, create: t('connect.keys.create'), once: t('connect.keys.once'), copy: t('connect.copy'), copied: t('connect.copied') }} />
                <h2>{t('connect.keys.how')}</h2>
                <p>{t('connect.keys.how_text', { url: `${siteUrl()}${API_PATH}` })}</p>
                <pre className="cn-code" tabIndex={0}>{`curl ${siteUrl()}${API_PATH}/search_listings \\\n  -H "Authorization: Bearer yvk_…" \\\n  -d '{"query":"bicicleta","place":"Managua"}'`}</pre>
                <p className="muted">{t('connect.limit', { calls: CONNECT_RULES.callsPerHour })}</p>
              </>
            ) : null}
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
