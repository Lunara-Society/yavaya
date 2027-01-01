import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import type { MessageKey } from '@/i18n';
import { monthName, priceWords } from '@/i18n/prices';
import { getTranslator } from '@/i18n/server';
import { SITE_STATS_RULES, TODAY_RULES, TOGETHER_RULES as R } from '@/config/business-rules';
import { db } from '@/server/db/client';
import { getWhatsapp } from '@/server/domains/mercadito/service';
import { whatsappLink } from '@/server/domains/mercadito/rules';
import { priceOf } from '@/server/domains/prices/estimate';
import { pricesOf, type Known } from '@/server/domains/prices/service';
import { memberPlace } from '@/server/domains/roxi/world';
import { placeByCode } from '@/server/domains/today/place';
import { earsOf, townOf } from '@/server/domains/today/service';
import { costOf, grainOf, portionOf } from '@/server/domains/together/parts';
import { listBuys, SHARE, TOGETHER_PAGE, type BuyView } from '@/server/domains/together/service';
import { siteUrl } from '@/server/seo';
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
import { earAction, endAction, joinAction, leaveAction, reportAction, startAction } from './actions';
import { Hero } from './hero';
import { Plan } from './plan';
import { Sack } from './sack';
import { Take } from './take';
import { saysPortion } from './words';
import './juntos.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t('together.title'), description: t('together.lead'), alternates: await publicAlternates(TOGETHER_PAGE) };
}
export const dynamic = 'force-dynamic';

/** A message key. Matches "together.error.title"; rejects "<b>". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%3F%3Atogether%7Ctoday%7Csafety%29%5C.%5Ba-z_.%5D%2B%24 */
const KEY = /^(?:together|today|safety)\.[a-z_.]+$/;
const DONE = ['put', 'joined', 'complete', 'left', 'rest', 'done', 'off', 'ear', 'deaf', 'reported'] as const;
const REASONS = ['scam', 'danger', 'harassment', 'spam', 'other'] as const;
/** What is in the form when it opens: a quintal between ten is what most people know. */
const [PARTS, MINE, DAYS] = [10, 1, 7];

/** "Compremos juntos" (docs/TOGETHER.md): what the neighbours want to buy between several, and how to begin one. */
export default async function TogetherPage({ searchParams }: { searchParams: Promise<{ en?: string; error?: string; done?: string; n?: string; min?: string; max?: string }> }) {
  const { t, locale, language, theme, member, userId } = await shellContext();
  const { en, error, done, n, min, max } = await searchParams;
  const now = new Date();
  const home = userId ? await memberPlace(db(), userId) : null;
  // "En toda Centroamérica" is chosen with "todo"; without a choice, where they live.
  const looked = en === 'todo' ? null : en ? await placeByCode(db(), en) : home ? await placeByCode(db(), home.code) : null;
  const [{ yours, others }, timeZone, ears, phone, town] = await Promise.all([
    listBuys(db(), { viewerId: userId ?? null, now, ...(looked ? { placeCode: looked.code } : {}) }),
    userId ? viewerTimeZone(userId) : Promise.resolve(SITE_STATS_RULES.dayTimeZone),
    userId ? earsOf(db(), userId, [SHARE]) : [], userId ? getWhatsapp(db(), userId) : null,
    home ? placeByCode(db(), home.code).then((row) => (row ? townOf(db(), row.id) : null)) : null,
  ]);
  const countries = [...new Set([...yours, ...others].map(({ country }) => country))];
  const official = new Map<string, Known[]>(await Promise.all(countries.map(async (country): Promise<[string, Known[]]> => [country, (await pricesOf(db(), country, now)).prices.filter(({ kind }) => kind === 'shop')])));
  const money = (minor: number, currency: string) => formatLocalPrice(minor, currency, locale);
  const since = (at: Date) => at.toLocaleDateString(intlLocale(locale), { month: 'long', year: 'numeric', timeZone });
  const day = (at: Date) => at.toLocaleDateString(intlLocale(locale), { weekday: 'long', day: 'numeric', month: 'long', timeZone });
  const partsSay = (many: number) => (many === 1 ? t('together.part') : t('together.parts', { n: many }));
  const units = { lb: { one: t('together.unit.lb_one'), many: t('together.unit.lb') }, l: { one: t('together.unit.l_one'), many: t('together.unit.l') }, dozen: { one: t('together.unit.dozen_one'), many: t('together.unit.dozen') } };
  const takeWords = { units, sack: t('together.sack'), howMany: t('together.how_many'), part: t('together.part'), parts: t('together.parts'), pick: t('together.pick'), pickOf: t('together.pick_of') };
  const phoneBox = phone ? null : <label className="jt-phone"><span>{t('together.form.phone')}</span><input name="phone" type="tel" required placeholder="+505 8888 8888" autoComplete="tel" /><small>{t('together.form.phone_note')}</small></label>;

  /** What the pound comes to, next to what an office saw in the shops: whether it is worth it, also when it is not. */
  const compared = (buy: BuyView) => {
    const prices = (official.get(buy.country) ?? []).filter(({ currency }) => currency === buy.currency);
    const found = priceOf(buy.title, prices);
    const known = found?.said ? prices.find(({ food, amount }) => food === found.price.food && amount === found.price.amount) : undefined;
    if (!found || !known) return null;
    const out = buy.totalMinor / found.times;
    const saved = Math.floor((known.amount * found.times) / buy.parts - costOf(buy.totalMinor, buy.parts));
    return (
      <p className="jt-small">{t('together.out', { amount: money(Math.round(out), buy.currency), unit: priceWords(locale).unit[known.unit], shop: money(known.amount, buy.currency), who: known.origin, month: monthName(known.month, locale, now) })}{' '}
        {/* Under one of its coins there is nothing to say. */}
        <strong>{saved >= 100 ? t('together.save', { amount: money(Math.floor(saved / 100) * 100, buy.currency) }) : t('together.no_save')}</strong></p>
    );
  };

  const card = (buy: BuyView) => {
    const [left, going, portion, grain] = [buy.parts - buy.taken, ['open', 'full'].includes(buy.state) && buy.untilAt > now, portionOf(buy.title, buy.parts), grainOf(buy.title)];
    const each = money(costOf(buy.totalMinor, buy.parts), buy.currency);
    const id = <input type="hidden" name="id" value={buy.id} />;
    const joins = !buy.own && going && (left > 0 || buy.joined > 0);
    const facts = (
      <div className="jt-facts">
        <h3>{buy.title}</h3>
        <p className="jt-amount">{portion ? t('together.each_of', { amount: each, what: saysPortion({ units }, portion) }) : t('together.each', { amount: each })}</p>
        <p className={left && going ? 'jt-left' : 'jt-left is-shut'}>{buy.state === 'open' && going ? t(left === 1 ? 'together.left_one' : 'together.left', { n: left, parts: buy.parts }) : t(`together.${buy.state === 'open' ? 'missed' : buy.state}` as MessageKey)}</p>
        <p>{t('together.total', { total: money(buy.totalMinor, buy.currency), n: buy.parts })}</p>
        <p>{[buy.place, buy.corner].filter(Boolean).join(' · ')}{going && left ? ` · ${t('together.until', { day: day(buy.untilAt) })}` : ''}</p>
        {buy.detail ? <p>{buy.detail}</p> : null}
        {compared(buy)}
        {buy.own ? null : <p className="jt-small">{t('together.by', { name: buy.author.name, since: since(buy.author.since) })}{buy.author.verified ? ` · ${t('together.verified')}` : ''}</p>}
      </div>
    );
    return (
      <li key={buy.id} id={buy.id} className="jt-card">
        {facts}
        {joins && userId ? (
          <form action={joinAction} className="jt-join">{id}
            {buy.joined ? <p className="jt-in">{t('together.going', { parts: partsSay(buy.joined) })}</p> : null}
            <Take locale={locale} words={takeWords} buy={{ parts: buy.parts, taken: buy.taken - buy.joined, now: buy.joined, totalMinor: buy.totalMinor, currency: buy.currency, portion, grain }}>
              {phoneBox}
              <button type="submit" className="is-main">{t(buy.joined ? 'together.change' : 'together.join')}</button>
            </Take>
          </form>
        ) : (
          <div className="jt-join"><Sack parts={buy.parts} taken={buy.taken} grain={grain} label={t('together.sack', { parts: buy.parts, taken: buy.taken })} />
            {joins ? <div className="jt-take"><p className="jt-do"><a className="is-main" href={`/login?next=${encodeURIComponent(`${TOGETHER_PAGE}#${buy.id}`)}`}>{t('together.join_enter')}</a></p></div> : null}
            {buy.own ? (
              <div className="jt-take">
                <h4>{t('together.people')}</h4>
                <ul className="jt-people">
                  <li><span>{t('together.you')}</span> <b>{partsSay(buy.mine)}</b></li>
                  {buy.people.map((one) => <li key={`${one.name}${one.phone}`}><span>{one.name}</span> <b>{partsSay(one.parts)}</b>{one.phone ? <a href={whatsappLink(one.phone, t('together.message_owner', { name: one.name, title: buy.title, parts: partsSay(one.parts), amount: money(costOf(buy.totalMinor, buy.parts, one.parts), buy.currency) }))} target="_blank" rel="noopener">{t('together.write')}</a> : null}</li>)}
                </ul>
                {buy.people.length ? null : <p>{t('together.nobody')}</p>}
              </div>
            ) : null}
          </div>
        )}
        {buy.state === 'full' ? <p className="jt-agree">{t('together.agree')}</p> : null}
        <div className="jt-do">
          {buy.own && going && left ? <a className="is-main" href={`https://wa.me/?text=${encodeURIComponent(t('together.message_share', { title: buy.title, amount: each, url: `${siteUrl()}${TOGETHER_PAGE}#${buy.id}` }))}`} target="_blank" rel="noopener">{t('together.share')}</a> : null}
          {buy.own && going && left && buy.people.length ? <form action={endAction}>{id}<input type="hidden" name="how" value="rest" /><button type="submit">{t('together.rest')}</button></form> : null}
          {buy.own && (going || buy.state === 'full') && buy.people.length ? <form action={endAction}>{id}<input type="hidden" name="how" value="done" /><button type="submit">{t('together.bought')}</button></form> : null}
          {!buy.own && buy.phone ? <a href={whatsappLink(buy.phone, t(buy.joined ? 'together.message_in' : 'together.message_ask', { title: buy.title }))} target="_blank" rel="noopener">{t(buy.joined ? 'together.write' : 'together.ask')}</a> : null}
          {buy.joined && going ? <form action={leaveAction}>{id}<button type="submit" className="is-quiet">{t('together.leave')}</button></form> : null}
        </div>
        {buy.own && (going || buy.state === 'full') ? <details><summary>{t('together.off')}</summary><form action={endAction} className="jt-sure">{id}<input type="hidden" name="how" value="off" /><p>{t('together.sure_off')}</p><button type="submit">{t('together.yes_off')}</button></form></details> : null}
        {!buy.own && userId ? (
          <details><summary>{t('together.report')}</summary>
            <form action={reportAction} className="jt-sure">{id}
              <label><span>{t('together.report_why')}</span><select name="reason" defaultValue="scam">{REASONS.map((reason) => <option key={reason} value={reason}>{t(`together.reason.${reason}`)}</option>)}</select></label>
              <button type="submit">{t('together.report_send')}</button>
            </form>
          </details>
        ) : null}
      </li>
    );
  };
  const wishes = [...(town && !ears.some((ear) => ear.locationId === town.id) ? [{ locationId: town.id, place: town.name, on: false }] : []), ...ears.map((ear) => ({ ...ear, on: true }))];

  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="jt">
        <header><h1>{t('together.title')}</h1><p>{t('together.lead')}</p></header>
        <Hero words={{ all: t('together.hero'), sack: t('together.hero_sack'), homes: t('together.hero_homes'), each: t('together.hero_each') }} />
        {error && KEY.test(error) ? <p className="jt-say is-wrong" id="dicho" role="alert">{t(error as MessageKey, { n: Number(n) || TODAY_RULES.placesPerMember, min: Number(min) || R.partsMin, max: Number(max) || R.partsMax })}</p> : DONE.some((one) => one === done) ? <p className="jt-say" id="dicho" role="status">{t(`together.done.${done as (typeof DONE)[number]}`)}</p> : null}
        {error || done ? <Land to="dicho" turn={now.getTime()} /> : null}

        {yours.length ? <section className="jt-list"><h2>{t('together.yours')}</h2><ul>{yours.map(card)}</ul></section> : null}
        <section className="jt-list">
          <h2>{t('together.others')}</h2>
          <details className="jt-where"><summary>{looked ? t('together.in', { place: looked.name }) : t('together.everywhere')} · {t('together.change_place')}</summary>
            <form method="get" action={TOGETHER_PAGE}><PlacePicker name="en" value="code" labels={{ ...placePickerLabels(t), any: t('together.everywhere') }} anyValue="todo" initial={looked?.code ?? null} autoSubmit /><button type="submit">{t('together.see')}</button></form>
          </details>
          {others.length ? <ul>{others.map(card)}</ul> : <p>{looked ? t('together.none', { place: looked.name }) : t('together.none_all')} {t('together.none_first')}</p>}
        </section>

        {!userId ? (
          <section className="jt-part"><h2>{t('together.put')}</h2><p>{t('together.need_account')}</p><p className="jt-do"><a className="is-main" href={`/register?next=${TOGETHER_PAGE}`}>{t('auth.bar.register')}</a><a href={`/login?next=${TOGETHER_PAGE}`}>{t('nav.sign_in')}</a></p></section>
        ) : (
          <>
            <section className="jt-part">
              <details className="jt-put" open={Boolean(error) && done === undefined && error !== 'today.error.ears'}>
                <summary>{t('together.put')}</summary><p>{t('together.put_lead')}</p>
                <form action={startAction} id="nuevo" className="jt-new">
                  <KeepTyped form="together" />
                  <label><span>{t('together.form.title')}</span><input name="title" required minLength={R.titleMinLength} maxLength={R.titleMaxLength} placeholder={t('together.form.title_hint')} autoComplete="off" /></label>
                  <label><span>{t('together.form.total')}</span><input name="total" required inputMode="decimal" maxLength={12} autoComplete="off" /></label>
                  <div className="jt-two">
                    <label><span>{t('together.form.parts')}</span><input name="parts" type="number" inputMode="numeric" required min={R.partsMin} max={R.partsMax} defaultValue={PARTS} /></label>
                    <label><span>{t('together.form.mine')}</span><input name="mine" type="number" inputMode="numeric" required min={1} max={R.partsMax - 1} defaultValue={MINE} /></label>
                  </div>
                  <Plan currency={town?.currency ?? 'NIO'} locale={locale} partsMin={R.partsMin} partsMax={R.partsMax} words={{ units, sack: t('together.sack'), willBe: t('together.form.will_be'), willBeOf: t('together.form.will_be_of'), look: t('together.form.look'), lookOne: t('together.form.look_one') }} />
                  <fieldset><legend>{t('together.form.days')}</legend>{R.days.map((many) => <label key={many}><input type="radio" name="days" value={many} defaultChecked={many === DAYS} /><span>{t(`together.form.day_${many}`)}</span></label>)}</fieldset>
                  <label><span>{t('together.form.place')}</span><PlacePicker name="locationId" labels={placePickerLabels(t)} initial={town?.id ?? null} required /></label>
                  <label><span>{t('together.form.corner')} <em>{t('together.form.optional')}</em></span><input name="corner" maxLength={R.cornerMaxLength} placeholder={t('together.form.corner_hint')} autoComplete="off" /><small>{t('together.form.corner_note')}</small></label>
                  <label><span>{t('together.form.detail')} <em>{t('together.form.optional')}</em></span><textarea name="detail" rows={2} maxLength={R.detailMaxLength} placeholder={t('together.form.detail_hint')} /></label>
                  {phoneBox}
                  <button type="submit" className="is-main">{t('together.form.send')}</button>
                </form>
              </details>
            </section>
            <section className="jt-part" id="avisame">
              <h2>{t('together.ears')}</h2><p>{t('together.ears_lead')}</p>
              {town || ears.length ? null : <p>{t('together.need_place')} <a href="/account">{t('together.open_profile')}</a></p>}
              <ul className="jt-ears">{wishes.map((wish) => (
                <li key={wish.locationId}><span>{t('together.ear', { place: wish.place })}</span>
                  <form action={earAction}><input type="hidden" name="locationId" value={wish.locationId} /><input type="hidden" name="on" value={wish.on ? 'no' : 'yes'} /><button type="submit" className={wish.on ? 'is-quiet' : ''}>{t(wish.on ? 'together.ear.off' : 'together.ear.on')}</button></form>
                </li>
              ))}</ul>
              <PhoneAlerts words={alertWords(t)} brief />
            </section>
          </>
        )}
        <p className="jt-small">{t('together.safe')} {t('together.not_us')}</p>
      </article>
    </AppShell>
  );
}
