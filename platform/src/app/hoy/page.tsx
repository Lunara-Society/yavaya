import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import type { MessageKey } from '@/i18n';
import { getTranslator } from '@/i18n/server';
import { SITE_STATS_RULES, TODAY_RULES } from '@/config/business-rules';
import { db } from '@/server/db/client';
import { getWhatsapp } from '@/server/domains/mercadito/service';
import { whatsappLink } from '@/server/domains/mercadito/rules';
import { sayHour } from '@/server/domains/near/hour';
import { memberPlace } from '@/server/domains/roxi/world';
import { earsOf, isTodayKind, listToday, TODAY_KINDS, townOf, type NoticeView } from '@/server/domains/today/service';
import { placeByCode } from '@/server/domains/today/place';
import { instantToWallTime } from '@/server/time/zoned';
import { viewerTimeZone } from '@/server/time/viewer';
import { alertWords } from '@/ui/alerts/words';
import { PhoneAlerts } from '@/ui/alerts/phone-alerts';
import { AppShell } from '@/ui/components/app-shell';
import { KeepTyped } from '@/ui/components/keep-typed';
import { Land } from '@/ui/components/land';
import { placePickerLabels } from '@/ui/components/place-labels';
import { PlacePicker } from '@/ui/components/place-picker';
import { formatLocalPrice, intlLocale } from '@/ui/mercadito/format';
import { shellContext } from '@/ui/shell-context';
import { earAction, putAction, reportAction, takenAction } from './actions';
import { Fill } from './fill';
import { Sign } from './sign';
import './hoy.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t('today.title'), description: t('today.lead'), alternates: await publicAlternates('/hoy') };
}
export const dynamic = 'force-dynamic';

/** A message key. Matches "today.error.title"; rejects "<b>". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%3F%3Atoday%7Csafety%29%5C.%5Ba-z_.%5D%2B%24 */
const KEY = /^(?:today|safety)\.[a-z_.]+$/;
const DONE = ['put', 'taken', 'ear', 'deaf', 'reported'] as const;
const REASONS = ['scam', 'danger', 'harassment', 'spam', 'other'] as const;
const [HOURS_AHEAD, HOUR] = [3, 3_600_000];

/** "Hoy cerca de ti" (docs/TODAY.md): what there is for today where they live, and how to put something up or be told. */
export default async function TodayPage({ searchParams }: { searchParams: Promise<{ k?: string; en?: string; error?: string; done?: string; n?: string; hours?: string }> }) {
  const { t, locale, language, theme, member, userId } = await shellContext();
  const { k, en, error, done, n, hours } = await searchParams;
  const now = new Date();
  const kind = isTodayKind(k) ? k : undefined;
  const home = userId ? await memberPlace(db(), userId) : null;
  // "En toda Centroamérica" is chosen with "todo"; without a choice, where they live.
  const looked = en === 'todo' ? null : en ? await placeByCode(db(), en) : home ? await placeByCode(db(), home.code) : null;
  const [all, timeZone, ears, phone, town] = await Promise.all([
    listToday(db(), { viewerId: userId ?? null, now, ...(looked ? { placeCode: looked.code } : {}) }),
    userId ? viewerTimeZone(userId) : Promise.resolve(SITE_STATS_RULES.dayTimeZone),
    userId ? earsOf(db(), userId) : [], userId ? getWhatsapp(db(), userId) : null,
    home ? placeByCode(db(), home.code).then((row) => (row ? townOf(db(), row.id) : null)) : null,
  ]);
  const shown = kind ? all.filter((one) => one.kind === kind) : all;
  const hour = (at: Date) => sayHour(at, timeZone, intlLocale(locale));
  const since = (at: Date) => at.toLocaleDateString(intlLocale(locale), { month: 'long', year: 'numeric', timeZone });
  const counted = (of: 'work' | 'food') => { const many = all.filter((one) => one.kind === of).length; return t(`today.sign.${of}_${many === 1 ? 'one' : 'many'}`, { n: many }); };
  const at = (more: Record<string, string | undefined>) => { const query = new URLSearchParams(Object.entries({ k: kind, en, ...more }).flatMap(([key, value]) => (value ? [[key, value]] : []))).toString(); return `/hoy${query ? `?${query}` : ''}`; };
  const later = instantToWallTime(new Date(now.getTime() + HOURS_AHEAD * HOUR), timeZone).slice(11, 16);
  /** "C$", and not "NIO". */
  const sign = (currency: string) => new Intl.NumberFormat(intlLocale(locale), { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find(({ type }) => type === 'currency')?.value ?? currency;
  const wishes = [...(town ? TODAY_KINDS.filter((of) => !ears.some((ear) => ear.kind === of && ear.locationId === town.id)).map((of) => ({ kind: of, locationId: town.id, place: town.name, on: false })) : []), ...ears.map((ear) => ({ ...ear, on: true }))];

  const card = (one: NoticeView) => {
    const [whole, left] = [one.untilAt.getTime() - one.startedAt.getTime(), one.untilAt.getTime() - now.getTime()];
    return (
      <li key={one.id} id={one.id} className={`hy-card is-${one.kind}`}>
        <p className="hy-kind">{t(`today.one_${one.kind}`)}</p>
        <h2>{one.title}</h2>
        <p className="hy-amount">{t(one.kind === 'work' ? 'today.pays' : 'today.costs', { amount: formatLocalPrice(one.amountMinor, one.currency, locale) })}</p>
        <p>{[one.place, one.corner].filter(Boolean).join(' · ')}</p>
        {one.detail ? <p>{one.detail}</p> : null}
        <p className="hy-until"><span>{t('today.until', { hour: hour(one.untilAt) })}</span><i style={{ '--left': `${Math.round((left / whole) * 100)}%`, '--for': `${Math.round(left / 1000)}s` } as React.CSSProperties} /></p>
        <p className="hy-small">{t('today.by', { name: one.author.name, since: since(one.author.since) })}{one.author.verified ? ` · ${t('today.verified')}` : ''}</p>
        {one.own ? (
          <form action={takenAction}><input type="hidden" name="id" value={one.id} /><span className="hy-small">{t('today.yours')}</span><button type="submit">{t(`today.taken_${one.kind}`)}</button></form>
        ) : (
          <>
            <p className="hy-do"><a className="is-main" {...(one.phone ? { href: whatsappLink(one.phone, t(`today.message_${one.kind}`, { title: one.title })), target: '_blank', rel: 'noopener' } : { href: '/login?next=/hoy' })}>{t(one.phone ? 'today.write' : 'today.write_enter')}</a></p>
            {userId ? (
              <details><summary>{t('today.report')}</summary>
                <form action={reportAction} className="hy-report"><input type="hidden" name="id" value={one.id} />
                  <label><span>{t('today.report_why')}</span><select name="reason" defaultValue="scam">{REASONS.map((reason) => <option key={reason} value={reason}>{t(`today.reason.${reason}`)}</option>)}</select></label>
                  <button type="submit">{t('today.report_send')}</button>
                </form>
              </details>
            ) : null}
          </>
        )}
      </li>
    );
  };

  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="hy">
        <header><h1>{t('today.title')}</h1><p>{t('today.lead')}</p></header>
        <Sign hour={Number(instantToWallTime(now, timeZone).slice(11, 13))} today={t('today.sign.today')} lines={[counted('work'), counted('food')]} label={t('today.sign.label', { work: counted('work'), food: counted('food') })} />
        {error && KEY.test(error) ? <p className="hy-say is-wrong" id="dicho" role="alert">{t(error as MessageKey, { n: Number(n) || 0, hours: Number(hours) || TODAY_RULES.longestHours })}</p> : DONE.some((one) => one === done) ? <p className="hy-say" id="dicho" role="status">{t(`today.done.${done as (typeof DONE)[number]}`)}</p> : null}
        {error || done ? <Land to="dicho" turn={now.getTime()} /> : null}

        <section className="hy-list">
          <nav aria-label={t('today.title')}>{([undefined, ...TODAY_KINDS] as const).map((of) => <a key={of ?? 'all'} href={at({ k: of })} aria-current={kind === of ? 'true' : undefined}>{t(`today.${of ?? 'all'}`)}</a>)}</nav>
          <details className="hy-where"><summary>{looked ? t('today.in', { place: looked.name }) : t('today.everywhere')} · {t('today.change_place')}</summary>
            <form method="get" action="/hoy">{kind ? <input type="hidden" name="k" value={kind} /> : null}<PlacePicker name="en" value="code" labels={{ ...placePickerLabels(t), any: t('today.everywhere') }} anyValue="todo" initial={looked?.code ?? null} autoSubmit /><button type="submit">{t('today.see')}</button></form>
          </details>
          {shown.length ? <ul>{shown.map(card)}</ul> : <p className="hy-none">{looked ? t('today.none', { place: looked.name }) : t('today.none_all')} {t('today.none_first')}</p>}
        </section>

        {!userId ? (
          <section className="hy-part"><h2>{t('today.put')}</h2><p>{t('today.need_account')}</p><p className="hy-do"><a className="is-main" href="/register?next=/hoy">{t('auth.bar.register')}</a><a href="/login?next=/hoy">{t('nav.sign_in')}</a></p></section>
        ) : (
          <>
            <section className="hy-part">
              <details className="hy-put" open={Boolean(error) && done === undefined && error !== 'today.error.ears'}>
              <summary>{t('today.put')}</summary><p>{t('today.put_lead')}</p>
              <form action={putAction} id="nuevo" className="hy-new">
                <KeepTyped form="today" />
                <fieldset><legend>{t('today.form.kind')}</legend>{TODAY_KINDS.map((of, i) => <label key={of}><input type="radio" name="kind" value={of} defaultChecked={i === 0} /><span>{t(`today.form.${of}`)}</span></label>)}</fieldset>
                <label><span>{t('today.form.title')}</span><input name="title" required minLength={TODAY_RULES.titleMinLength} maxLength={TODAY_RULES.titleMaxLength} placeholder={t('today.form.title_hint')} autoComplete="off" /></label>
                <div className="hy-two">
                  <label><span>{t('today.form.amount')}{town?.currency ? ` (${sign(town.currency)})` : ''}</span><input name="amount" required inputMode="decimal" maxLength={12} autoComplete="off" /></label>
                  <label><span>{t('today.form.until')}</span><input name="until" type="time" required defaultValue={later} /></label>
                </div>
                <label><span>{t('today.form.place')}</span><PlacePicker name="locationId" labels={placePickerLabels(t)} initial={town?.id ?? null} required /></label>
                <label><span>{t('today.form.corner')} <em>{t('today.form.optional')}</em></span><input name="corner" maxLength={TODAY_RULES.cornerMaxLength} placeholder={t('today.form.corner_hint')} autoComplete="off" /><small>{t('today.form.corner_note')}</small></label>
                <label><span>{t('today.form.detail')} <em>{t('today.form.optional')}</em></span><textarea name="detail" rows={2} maxLength={TODAY_RULES.detailMaxLength} /></label>
                {phone ? null : <label><span>{t('today.form.phone')}</span><input name="phone" type="tel" required placeholder="+505 8888 8888" autoComplete="tel" /><small>{t('today.form.phone_note')}</small></label>}
                <button type="submit" className="is-main">{t('today.form.send')}</button>
              </form>
              </details>
              <Fill />
            </section>
            <section className="hy-part" id="avisame">
              <h2>{t('today.ears')}</h2><p>{t('today.ears_lead')}</p>
              {town || ears.length ? null : <p>{t('today.need_place')} <a href="/account">{t('today.open_profile')}</a></p>}
              <ul className="hy-ears">{wishes.map((wish) => (
                <li key={`${wish.kind}${wish.locationId}`}><span>{t(`today.ear.${wish.kind}`, { place: wish.place })}</span>
                  <form action={earAction}><input type="hidden" name="kind" value={wish.kind} /><input type="hidden" name="locationId" value={wish.locationId} /><input type="hidden" name="on" value={wish.on ? 'no' : 'yes'} /><button type="submit" className={wish.on ? 'is-quiet' : ''}>{t(wish.on ? 'today.ear.off' : 'today.ear.on')}</button></form>
                </li>
              ))}</ul>
              <PhoneAlerts words={alertWords(t)} brief />
            </section>
          </>
        )}
        <p className="hy-do"><a href="/juntos">{t('together.title')}</a></p>
        <p className="hy-small">{t('today.safe')} <a href="/llego">{t('today.safe_link')}</a>. {t('today.not_us')}</p>
      </article>
    </AppShell>
  );
}
