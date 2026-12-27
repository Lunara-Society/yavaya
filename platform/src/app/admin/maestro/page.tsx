import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { MessageKey } from '@/i18n';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { db } from '@/server/db/client';
import { isFounder } from '@/server/domains/film-studio/access';
import { classNow } from '@/server/domains/roxi/school/class';
import { abilities, lessons, type Kept } from '@/server/domains/roxi/school/store';
import { siteUrl } from '@/server/seo';
import { intlLocale } from '@/ui/mercadito/format';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { closeAction, publishAction, removeAction } from './actions';
import { OpenClass } from './client';
import './maestro.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false } };

/** So many whole lessons at once are read on a telephone; past that the page weighs more than what is read of it. */
const AT_ONCE = 20;

const DONE = ['closed', 'published', 'nothing', 'removed'];

/** Roxi's class (docs/roxi/SCHOOL.md): the founder opens it, reads what came in, publishes it and closes it. */
export default async function SchoolPage({ searchParams }: { searchParams: Promise<{ hecho?: string; todas?: string }> }) {
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  if (!userId) redirect(await signInPath());
  const session = await currentSession();
  if (!(await isFounder(db(), session ? { userId: session.user.userId, status: session.user.status } : null))) notFound();
  const { hecho, todas } = await searchParams;
  const [open, all, can] = await Promise.all([classNow(db(), userId), lessons(db()), abilities(db())]);
  const at = (date: Date) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Managua' }).format(date);
  const of = (state: Kept['state']) => all.filter((one) => one.state === state);
  const [ready, look, on] = [of('ready'), of('look'), of('on')];

  const card = ({ id, title, state, look: why, uses, lesson }: Kept) => (
    <details key={id} className="sc-lesson">
      <summary><strong>{title}</strong>{why.length && state === 'look' ? <span className="muted"> {why.map((one) => t(`school.look.${one}`)).join('. ')}.</span> : null}{state === 'on' ? <span className="muted"> {uses === 1 ? t('school.uses_one') : t('school.uses', { n: uses })}</span> : null}</summary>
      <div lang="es">
        <h4 lang={language}>{t('school.asks')}</h4>
        <p>{lesson.asks.join(' · ')}</p>
        {lesson.kind === 'recipe' ? (
          <>
            <h4 lang={language}>{t('school.questions')}</h4>
            <ol>{lesson.questions.map(({ key, ask, example, options }) => <li key={key}>{ask}{example || options ? <span className="muted"> {options?.join(' / ') ?? example}</span> : null}</li>)}</ol>
            <h4 lang={language}>{t('school.results')}</h4>
            {lesson.results.map((text, i) => <div key={i}><p className="muted" lang={language}>{t('school.version', { n: i + 1 })}</p><pre>{text}</pre></div>)}
            {lesson.tip ? <p>{lesson.tip}</p> : null}
          </>
        ) : (
          <>
            <h4 lang={language}>{t('school.says')}</h4>
            {lesson.lines.map((line) => <p key={line}>{line}</p>)}
            {lesson.steps ? <ol>{lesson.steps.map((step) => <li key={step}>{step}</li>)}</ol> : null}
            {lesson.sources?.length ? <p><span lang={language}>{t('school.sources')}</span>: {lesson.sources.map(({ name, url }, i) => <span key={url}>{i ? ', ' : ''}<a href={url} rel="noopener nofollow" target="_blank">{name}</a></span>)}{lesson.read ? ` (${lesson.read})` : ''}</p> : null}
          </>
        )}
      </div>
      <div className="sc-do">
        {state === 'on' ? null : <form action={publishAction}><input type="hidden" name="id" value={id} /><button type="submit" className="btn btn-gold" aria-label={`${t('school.publish')}: ${title}`}>{t('school.publish')}</button></form>}
        <form action={removeAction}><input type="hidden" name="id" value={id} /><button type="submit" className="btn btn-line" aria-label={`${t('school.remove')}: ${title}`}>{t('school.remove')}</button></form>
      </div>
    </details>
  );

  const cards = (some: readonly Kept[]) => (
    <>
      {(todas ? some : some.slice(0, AT_ONCE)).map(card)}
      {!todas && some.length > AT_ONCE ? <p><Link className="btn btn-line" href="/admin/maestro?todas=si" prefetch={false}>{t('school.all', { n: some.length })}</Link></p> : null}
    </>
  );
  const download = <a className="btn btn-line" href="/admin/maestro/lecciones" download>{t('school.download')}</a>;

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <div className="wrap sc">
        <p><Link href="/admin">← {t('nav.panel')}</Link></p>
        <h1>{t('school.title')}</h1>
        <p className="muted">{t('school.lead')}</p>
        {hecho && DONE.includes(hecho) ? <p className="mk-banner" role="status">{t(`school.done.${hecho}` as MessageKey)}</p> : null}

        <section className="card ops-section">
          <p><strong>{open ? t('school.open', { date: at(open.until) }) : t('school.closed')}</strong></p>
          {open ? <p className="muted">{open.lastUsedAt ? t('school.used', { date: at(open.lastUsedAt) }) : t('school.unused')}</p> : null}
          <OpenClass site={siteUrl()} words={{ open: t(open ? 'school.open.again' : 'school.open.do'), message: t('school.message'), once: t('school.message.once'), copy: t('school.message.copy'), copied: t('school.message.copied') }} />
          {open ? <form action={closeAction} className="sc-close"><button type="submit" className="btn btn-line">{t('school.close.do')}</button></form> : null}
        </section>

        {all.length ? null : (
          <section className="card ops-section">
            <h2>{t('school.how.title')}</h2>
            <ol>{(['1', '2', '3', '4'] as const).map((step) => <li key={step}>{t(`school.how.${step}`)}</li>)}</ol>
            <p className="muted">{t('school.none')}</p>
          </section>
        )}

        {ready.length ? (
          <section className="card ops-section">
            <h2>{t('school.ready', { n: ready.length })}</h2>
            <p>{t('school.privacy')}</p>
            {ready.length > AT_ONCE ? <><p><strong>{t('school.many')}</strong></p><p>{download}</p></> : null}
            {cards(ready)}
            {ready.length > 1 ? <form action={publishAction} className="sc-all"><button type="submit" className="btn btn-gold">{t('school.ready.do', { n: ready.length })}</button></form> : null}
          </section>
        ) : null}
        {look.length ? <section className="card ops-section"><h2>{t('school.look', { n: look.length })}</h2><p>{t('school.look.lead')}</p>{cards(look)}</section> : null}
        {on.length ? <section className="card ops-section"><h2>{t('school.on', { n: on.length })}</h2>{cards(on)}</section> : null}
        {can.length ? (
          <section className="card ops-section">
            <h2>{t('school.can', { n: can.length })}</h2>
            <p>{t('school.can.lead')}</p>
            {(todas ? can : can.slice(0, AT_ONCE)).map(({ id, name, what, how, needs }) => (
              <details key={id} className="sc-lesson">
                <summary><strong>{name}</strong></summary>
                <p>{what}</p>
                {how ? <pre>{how}</pre> : null}
                <p className="muted">{needs.join(', ')}</p>
                <div className="sc-do"><form action={removeAction}><input type="hidden" name="id" value={id} /><button type="submit" className="btn btn-line" aria-label={`${t('school.remove')}: ${name}`}>{t('school.remove')}</button></form></div>
              </details>
            ))}
            {!todas && can.length > AT_ONCE ? <p><Link className="btn btn-line" href="/admin/maestro?todas=si" prefetch={false}>{t('school.all', { n: can.length })}</Link></p> : null}
          </section>
        ) : null}

        <p className="sc-foot">
          {all.length || can.length ? download : null}
          <Link className="btn btn-line" href="/roxi/pidele">{t('school.see')}</Link>
        </p>
      </div>
    </SiteShell>
  );
}
