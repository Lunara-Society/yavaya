import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { guidesContent } from '@/i18n/guides';
import { monthName, nameAlone, priceWords } from '@/i18n/prices';
import { getTranslator } from '@/i18n/server';
import { db } from '@/server/db/client';
import { countriesWithPrices, monthsOf, moved, pricesOf, type Known } from '@/server/domains/prices/service';
import { memberPlace } from '@/server/domains/roxi/world';
import { AppShell } from '@/ui/components/app-shell';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { shellContext } from '@/ui/shell-context';
import { Arrow, Line, Scale } from './drawings';
import './precios.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { page } = priceWords(locale);
  return { title: page.title, description: page.description, alternates: await publicAlternates('/a-cuanto-esta') };
}
export const dynamic = 'force-dynamic';

const MOVERS = 3;
type Search = { pais?: string };

/** What basic things cost, by the office of each country (docs/roxi/PRICES.md). Everything on it was read from them; what they do not say is not here. */
export default async function PricesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { t, locale, language, theme, member, userId } = await shellContext();
  const words = priceWords(locale);
  const { page } = words;
  const names = guidesContent(locale).countries;
  const now = new Date();
  // The one with most prices goes first: which one it is comes from what was read.
  const countries = await countriesWithPrices(db(), now);
  const [{ pais }, home] = await Promise.all([searchParams, userId ? memberPlace(db(), userId) : null]);
  const mine = home?.code.split('.')[1];
  const country = [pais, mine, countries[0]].find((one) => one !== undefined && one in names);
  const [{ prices, basket }, months] = country ? await Promise.all([pricesOf(db(), country, now), monthsOf(db(), country, now)]) : [{ prices: [], basket: null }, new Map<string, Array<{ month: string; amount: number }>>()];
  const tabs = [...new Set([...countries, ...(country ? [country] : [])])];

  const money = (one: Pick<Known, 'currency'>, amount: number) => formatLocalPrice(amount, one.currency, locale);
  const month = (value: string) => monthName(value, locale, now);
  const city = (one: Known) => (one.place === 'country' ? '' : words.place[one.place] ?? one.place);
  const nameOf = (one: Known) => nameAlone(words.food[one.food][0]);
  const how = (one: Pick<Known, 'amount' | 'before'>) => (one.before ? moved(one.amount, one.before.amount) : null);
  const lineOf = (key: string) => months.get(key) ?? [];
  const keyOf = (one: Known) => [one.food, one.kind, one.place].join('|');
  const [shop, wholesale] = [prices.filter(({ kind }) => kind === 'shop'), prices.filter(({ kind }) => kind === 'wholesale')];
  const part = (one: Known) => (one.before ? (one.amount - one.before.amount) / one.before.amount : 0);
  const ranked = [...shop].sort((a, b) => part(b) - part(a));
  const up = ranked.filter((one) => how(one) === 'up').slice(0, MOVERS);
  const down = ranked.reverse().filter((one) => how(one) === 'down').slice(0, MOVERS);
  const list = locale === 'es' ? 'Apunta' : 'Add';

  const weighed = lineOf('basket|shop|country').map(({ amount }) => amount);
  const ofBasket = basket ? [
    weighed.length > 3 && basket.amount === Math.max(...weighed) ? page.highest(weighed.length) : weighed.length > 3 && basket.amount === Math.min(...weighed) ? page.lowest(weighed.length) : '',
    basket.yearAgo ? words.year(money(basket, basket.yearAgo.amount)) : basket.before ? words.same(month(basket.before.month)) : '',
  ].filter(Boolean) : [];

  const change = (one: Known) => {
    const way = how(one);
    if (!one.before || !way || way === 'same') return null;
    return <span className={`pq-way is-${way}`}><Arrow way={way} />{money(one, Math.abs(one.amount - one.before.amount))}</span>;
  };
  const tag = (one: Known) => {
    const line = lineOf(keyOf(one));
    return (
      <li key={keyOf(one)}>
        <details className="pq-tag">
          <summary>
            <span className="pq-name">{nameOf(one)}{city(one) ? <small>{city(one)}</small> : null}</span>
            <Line points={line} />
            <span className="pq-cost"><b>{money(one, one.amount)}</b><small>{words.unit[one.unit]}</small></span>
            {change(one)}
          </summary>
          <div className="pq-more">
            <Line points={line} big label={`${page.yearLine}: ${line.map(({ month: at, amount }) => `${month(at)} ${money(one, amount)}`).join(', ')}`} ends={line.length > 1 ? [{ month: month(line[0]!.month), amount: money(one, line[0]!.amount) }, { month: month(one.month), amount: money(one, one.amount) }] : undefined} />
            <p>{[one.before && how(one) !== 'same' ? words[how(one) as 'up' | 'down'](month(one.before.month), money(one, one.before.amount)) : one.before ? words.same(month(one.before.month)) : '', one.yearAgo ? words.year(money(one, one.yearAgo.amount)) : ''].filter(Boolean).join(' ')}</p>
            {one.kind === 'shop' ? <a href={`/roxi/chat#di=${encodeURIComponent(`${list} ${nameOf(one).toLocaleLowerCase('es')}`)}`}>{words.put(nameOf(one).toLocaleLowerCase('es'))}</a> : null}
          </div>
        </details>
      </li>
    );
  };
  const movers = (title: string, way: 'up' | 'down', some: readonly Known[]) => (some.length ? (
    <section className={`pq-movers is-${way}`}>
      <h2><Arrow way={way} />{title}</h2>
      <ol>{some.map((one) => <li key={one.food}><span>{nameOf(one)}</span><b>{money(one, one.amount)}</b><small>{page.then(money(one, one.before!.amount))}</small></li>)}</ol>
    </section>
  ) : null);

  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="pq">
        <header className="pq-hero">
          <div className="pq-words">
            <h1>{page.title}</h1>
            <p>{page.lead}</p>
            <nav aria-label={page.country}>{tabs.map((one) => <a key={one} href={`/a-cuanto-esta?pais=${one}`} aria-current={one === country ? 'page' : undefined}>{names[one]}</a>)}</nav>
          </div>
          {basket ? <Scale months={lineOf('basket|shop|country')} title={page.basket} cost={money(basket, basket.amount)} month={month(basket.month)} each={page.month} change={ofBasket} /> : null}
        </header>
        {up.length || down.length ? <div className="pq-moved">{movers(page.most, 'up', up)}{movers(page.least, 'down', down)}</div> : null}
        {!prices.length ? <p className="pq-empty">{page.empty}</p> : null}
        {shop.length ? <section><h2>{page.shop}</h2><ul className="pq-list">{shop.map(tag)}</ul></section> : null}
        {wholesale.length ? <section><h2>{page.wholesale}</h2><p className="pq-lead">{page.wholesaleLead}</p><ul className="pq-list">{wholesale.map(tag)}</ul></section> : null}
        <p className="pq-do"><a href="/roxi/lista">{page.list}</a><a href="/roxi/chat">{page.ask}</a></p>
        <footer className="pq-from"><h2>{page.sources}</h2><p>{page.care}</p><p>{basket ? page.inide : page.fao}{basket && wholesale.length ? ` ${page.fao}` : ''}</p><p>{[...new Set(prices.map(({ origin }) => origin))].join(' · ')}</p></footer>
      </article>
    </AppShell>
  );
}
