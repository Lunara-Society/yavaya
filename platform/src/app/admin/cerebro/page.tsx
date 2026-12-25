import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { MIND_RULES } from '@/config/business-rules';
import type { MessageKey } from '@/i18n';
import { mindEs } from '@/i18n/dictionaries/mind';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { db } from '@/server/db/client';
import { isFounder } from '@/server/domains/film-studio/access';
import { lastDays } from '@/server/domains/roxi/mind/budget';
import { mindState } from '@/server/domains/roxi/mind/key';
import { intlLocale } from '@/ui/mercadito/format';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { forgetAction, openAction, saveAction } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false } };

const PROVIDER = 'https://dash.cloudflare.com/?to=/:account/ai/workers-ai';
const STEPS = ['1', '2', '3', '4', '5'] as const;
const DONE = ['saved', 'paused', 'resumed', 'removed'];

/** Roxi's brain (docs/roxi/BRAIN.md): the founder gives it its key here, and sees how much of the free day it uses. */
export default async function MindPage({ searchParams }: { searchParams: Promise<{ hecho?: string; error?: string }> }) {
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  if (!userId) redirect(await signInPath());
  const session = await currentSession();
  if (!(await isFounder(db(), session ? { userId: session.user.userId, status: session.user.status } : null))) notFound();
  const { hecho, error } = await searchParams;
  const [state, days] = await Promise.all([mindState(db()), lastDays(db())]);
  const { saved } = state;
  const intl = intlLocale(locale);
  const date = (iso: string) => new Intl.DateTimeFormat(intl, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(iso));
  const share = (neurons: number) => new Intl.NumberFormat(intl, { style: 'percent', maximumFractionDigits: 0 }).format(neurons / MIND_RULES.freeNeuronsPerDay);
  const works = saved?.readable;
  const form = (
    <form action={saveAction} className="mk-form">
      <label><span>{t('mind.field.account')}</span><input name="account" required maxLength={200} autoComplete="off" spellCheck={false} autoCapitalize="none" /></label>
      <label><span>{t('mind.field.key')}</span><input name="key" type="password" required maxLength={300} autoComplete="off" /></label>
      <button type="submit" className="btn btn-gold">{t('mind.save')}</button>
    </form>
  );
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <div className="wrap">
        <p><Link href="/admin">← {t('nav.panel')}</Link></p>
        <h1>{t('mind.title')}</h1>
        <p className="muted">{t('mind.lead')}</p>
        {hecho && DONE.includes(hecho) ? <p className="mk-banner" role="status">{t(`mind.done.${hecho}` as MessageKey)}</p> : null}
        {error && error in mindEs ? <p className="mk-error" role="alert">{t(error as MessageKey)}</p> : null}

        <section className="card ops-section">
          <p><strong>{!state.canSave ? t('mind.no_box') : !saved ? t('mind.none') : !works ? t('mind.unreadable') : saved.open ? t('mind.on', { date: date(saved.savedAt), account: saved.account }) : t('mind.off')}</strong></p>
          {works ? (
            <div className="ops-visits-link">
              <Link className="btn btn-gold" href="/roxi/chat">{t('mind.try')}</Link>{' '}
              <form action={openAction} style={{ display: 'inline' }}><input type="hidden" name="open" value={saved.open ? 'no' : 'yes'} /><button type="submit" className="btn btn-line">{t(saved.open ? 'mind.pause' : 'mind.resume')}</button></form>
            </div>
          ) : null}
        </section>

        {state.canSave && !works ? (
          <section className="card ops-section">
            <h2>{t('mind.how.title')}</h2>
            <ol>{STEPS.map((step) => <li key={step}>{t(`mind.how.${step}`)}</li>)}</ol>
            <p><a className="btn btn-line" href={PROVIDER} target="_blank" rel="noopener">{t('mind.how.open')}</a></p>
            {form}
          </section>
        ) : null}

        <section className="card ops-section">
          <h2>{t('mind.days.title')}</h2>
          {days.length ? (
            <table className="table">
              <thead><tr><th>{t('mind.days.day')}</th><th>{t('mind.days.answers')}</th><th>{t('mind.days.used')}</th><th>{t('mind.days.failures')}</th></tr></thead>
              <tbody>{days.map((day) => <tr key={day.day}><td>{date(`${day.day}T12:00:00Z`)}</td><td>{day.answers}</td><td>{share(day.neurons)}</td><td>{day.failures}</td></tr>)}</tbody>
            </table>
          ) : <p>{t('mind.days.none')}</p>}
          <p className="muted">{t('mind.days.note')}</p>
          <h3>{t('mind.free.title')}</h3>
          <p>{t('mind.free.body')}</p>
        </section>

        {state.canSave && works ? (
          <details className="card ops-section">
            <summary>{t('mind.change')}</summary>
            {form}
            <form action={forgetAction}><button type="submit" className="btn btn-line">{t('mind.remove')}</button></form>
          </details>
        ) : null}
      </div>
    </SiteShell>
  );
}
