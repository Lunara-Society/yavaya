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
import { intlLocale } from '@/ui/mercadito/format';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { closeAction, publishAction, removeAction } from './actions';
import { OpenClass, PasteLessons } from './client';
import { plain } from '@/server/domains/roxi/guides/listen';
import './maestro.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false } };

/** So many whole lessons at once are read on a telephone; past that the page weighs more than what is read of it. */
const AT_ONCE = 20;

const LISTS = ['on', 'look', 'ready', 'can'] as const;
type List = (typeof LISTS)[number];
const DONE = ['closed', 'published', 'nothing', 'removed'];

/** Roxi's class (docs/roxi/SCHOOL.md): the founder opens it, sees what came in, takes out what he does not want and closes it. */
export default async function SchoolPage({ searchParams }: { searchParams: Promise<{ hecho?: string; busca?: string; ver?: string; p?: string }> }) {
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  if (!userId) redirect(await signInPath());
  const session = await currentSession();
  if (!(await isFounder(db(), session ? { userId: session.user.userId, status: session.user.status } : null))) notFound();
  const { hecho, busca = '', ver, p } = await searchParams;
  const [open, everything, everyAbility] = await Promise.all([classNow(db(), userId), lessons(db()), abilities(db())]);
  /** Every word of it, in the title or in the ways of asking. */
  const looked = plain(busca.slice(0, 80)).split(/\s+/).filter(Boolean);
  const has = (...texts: string[]) => { const said = plain(texts.join(' ')); return looked.every((word) => said.includes(word)); };
  const all = looked.length ? everything.filter(({ title, slug, lesson }) => has(title, slug, ...lesson.asks)) : everything;
  const can = looked.length ? everyAbility.filter(({ name, what }) => has(name, what)) : everyAbility;
  const alone = (LISTS as readonly string[]).includes(ver ?? '') ? ver as List : null;
  const turn = alone ? Math.max(1, Math.trunc(Number(p)) || 1) : 1;
  const shown = <T,>(some: readonly T[]): readonly T[] => some.slice((turn - 1) * AT_ONCE, turn * AT_ONCE);
  const goes = (list: List, page: number) => `/admin/maestro?${new URLSearchParams({ ...(busca ? { busca } : {}), ver: list, p: String(page) })}`;
  const more = (list: List, n: number) => {
    const last = Math.ceil(n / AT_ONCE);
    return last < 2 ? null : (
      <nav className="sc-turn" aria-label={t('school.pages')}>
        {turn > 1 ? <Link className="btn btn-line" href={goes(list, turn - 1)} prefetch={false}>{t('school.before')}</Link> : null}
        <span className="muted">{t('school.page', { n: turn, of: last })}</span>
        {turn < last ? <Link className="btn btn-line" href={goes(list, turn + 1)} prefetch={false}>{t('school.after')}</Link> : null}
      </nav>
    );
  };
  const at = (date: Date) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Managua' }).format(date);
  const of = (state: Kept['state']) => all.filter((one) => one.state === state);
  const [ready, look, on] = [of('ready'), of('look'), of('on')];

  const card = ({ id, title, state, look: why, uses, lesson }: Kept) => (
    <details key={id} className="sc-lesson">
      <summary><strong>{title}</strong>{why.length ? <span className="muted"> {why.map((one) => t(`school.look.${one}`)).join('. ')}.</span> : null}{state === 'on' ? <span className="muted"> {uses === 1 ? t('school.uses_one') : t('school.uses', { n: uses })}</span> : null}</summary>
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

  const cards = (list: List, some: readonly Kept[]) => <>{shown(some).map(card)}{more(list, some.length)}</>;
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
          <OpenClass words={{ open: t(open ? 'school.open.again' : 'school.open.do'), message: t('school.message'), once: t('school.message.once'), copy: t('school.message.copy'), copied: t('school.message.copied') }} />
          {open ? <form action={closeAction} className="sc-close"><button type="submit" className="btn btn-line">{t('school.close.do')}</button></form> : null}
        </section>

        <section className="card ops-section">
          <h2>{t('school.paste.title')}</h2>
          <PasteLessons words={{ label: t('school.paste.label'), hint: t('school.paste.hint'), do: t('school.paste.do'), busy: t('school.paste.busy'), fix: t('school.paste.fix'), copy: t('school.message.copy'), copied: t('school.message.copied') }} />
        </section>

        {everything.length ? null : (
          <section className="card ops-section">
            <h2>{t('school.how.title')}</h2>
            <ol>{(['1', '2', '3', '4'] as const).map((step) => <li key={step}>{t(`school.how.${step}`)}</li>)}</ol>
            <p className="muted">{t('school.none')}</p>
          </section>
        )}

        {everything.length > AT_ONCE || everyAbility.length > AT_ONCE ? (
          <form className="sc-search" role="search" action="/admin/maestro">
            <label><span>{t('school.search')}</span><input type="search" name="busca" defaultValue={busca} maxLength={80} /></label>
            <button type="submit" className="btn btn-line">{t('school.search.do')}</button>
          </form>
        ) : null}
        {alone || looked.length ? <p><Link href="/admin/maestro" prefetch={false}>← {t('school.back')}</Link></p> : null}
        {looked.length && !all.length && !can.length ? <p role="status">{t('school.search.none')}</p> : null}

        {look.length && (!alone || alone === 'look') ? <section className="card ops-section"><h2>{t('school.look', { n: look.length })}</h2><p>{t('school.look.lead')}</p>{cards('look', look)}</section> : null}
        {ready.length && (!alone || alone === 'ready') ? (
          <section className="card ops-section">
            <h2>{t('school.ready', { n: ready.length })}</h2>
            {cards('ready', ready)}
            {ready.length > 1 && !looked.length ? <form action={publishAction} className="sc-all"><button type="submit" className="btn btn-gold">{t('school.ready.do', { n: ready.length })}</button></form> : null}
          </section>
        ) : null}
        {on.length && (!alone || alone === 'on') ? <section className="card ops-section"><h2>{t('school.on', { n: on.length })}</h2><p className="muted">{t('school.on.lead')}</p>{cards('on', on)}</section> : null}
        {can.length && (!alone || alone === 'can') ? (
          <section className="card ops-section">
            <h2>{t('school.can', { n: can.length })}</h2>
            <p>{t('school.can.lead')}</p>
            {shown(can).map(({ id, name, what, how, needs }) => (
              <details key={id} className="sc-lesson">
                <summary><strong>{name}</strong></summary>
                <p>{what}</p>
                {how ? <pre>{how}</pre> : null}
                <p className="muted">{needs.join(', ')}</p>
                <div className="sc-do"><form action={removeAction}><input type="hidden" name="id" value={id} /><button type="submit" className="btn btn-line" aria-label={`${t('school.remove')}: ${name}`}>{t('school.remove')}</button></form></div>
              </details>
            ))}
            {more('can', can.length)}
          </section>
        ) : null}

        <p className="sc-foot">
          {everything.length || everyAbility.length ? download : null}
          <Link className="btn btn-line" href="/roxi/pidele">{t('school.see')}</Link>
        </p>
      </div>
    </SiteShell>
  );
}
