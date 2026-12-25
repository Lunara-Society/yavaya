'use client';

import { flushSync } from 'react-dom';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { applyList, listIn, NO_LIST, total, usual, type List, type Thing } from '@/server/domains/roxi/writing/list';
import { estimate, priceOf, type ListPrice } from '@/server/domains/prices/estimate';
import { hush, speak, wake, whenVoices } from './aloud';
import { storedList, storeList, tellServer, type Stored } from './list-store';
import { useListening } from './listening';

/**
 * The shopping list in the market (docs/roxi/LIST.md): one hand, a crowd, and often no signal. So each thing is a whole row
 * to press, what is bought goes down by itself, and everything happens on the telephone first.
 */
export type ShoppingWords = Record<'title' | 'lead' | 'empty' | 'add' | 'placeholder' | 'left' | 'done' | 'share' | 'tidy' | 'usual' | 'read' | 'total' | 'spent' | 'price' | 'remove' | 'offline' | 'kept' | 'keptHere' | 'all' | 'talk' | 'stop' | 'listening' | 'quiet' | 'blocked' | 'unheard', string>;
/** What each country's office says that things cost (docs/roxi/PRICES.md). */
export type Official = { country: string; name: string; currency: string; month: string; prices: readonly ListPrice[] };
export type CostWords = Record<'page' | 'near' | 'country' | 'one' | 'of' | 'official', string>;
/** The country they chose here, when Yavaya does not know it. */
const COUNTRY = 'yv.pais';
/** They are still writing: the server is told when they stop. */
const TELL_AFTER = 800;
const LONGEST = 600;

/** "Unos C$186": with cents it would look like a bill. */
const rounded = (value: number): number => (value >= 10 ? Math.round(value) : Math.round(value * 100) / 100);

type Lock = { release: () => Promise<void> };
/** The row that moves goes from its old place to the new one, where the browser knows how and people did not ask for stillness. */
function moving(change: () => void) {
  const start = (document as { startViewTransition?: (change: () => void) => unknown }).startViewTransition;
  if (!start || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { change(); return; }
  start.call(document, () => flushSync(change));
}

export function Shopping({ words, costs, official, locale, money, member, who, country }: { costs: CostWords; official: readonly Official[]; /** Whose list this telephone may show (list-store.ts). */ who?: string; words: ShoppingWords; locale: string; /** The money of where they live, as `Intl` names it. */ money: string | null; member: boolean; country?: string }) {
  const [stored, setStored] = useState<Stored>({ list: NO_LIST });
  const [ready, setReady] = useState(false);
  const [away, setAway] = useState(false);
  const [draft, setDraft] = useState('');
  const [voices, setVoices] = useState(false);
  const [reading, setReading] = useState(false);
  const [pricing, setPricing] = useState<string | null>(null);
  const [chosen, setChosen] = useState(country ?? '');
  const now = useRef<Stored>({ list: NO_LIST });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lock = useRef<Lock | null>(null);
  const { things } = stored.list;

  const put = useCallback((next: Stored) => { now.current = next; storeList(next); setStored(next); }, []);
  const tell = useCallback(async () => {
    if (!member) return;
    const sent = now.current;
    const answer = await tellServer(sent);
    setAway(answer === null);
    // What they wrote while it was going stays, and goes next.
    if (answer && now.current === sent) put(answer);
    else if (answer) { now.current = { ...now.current, version: answer.version }; timer.current = setTimeout(() => void tell(), TELL_AFTER); }
  }, [member, put]);
  const change = useCallback((list: List) => {
    put({ ...now.current, list, ...(member ? { waiting: true as const } : {}) });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void tell(), TELL_AFTER);
  }, [member, put, tell]);

  useEffect(() => {
    const before = storedList(who);
    now.current = before;
    setStored(before);
    setReady(true);
    if (!country) try { setChosen(localStorage.getItem(COUNTRY) ?? ''); } catch { /* They choose it again. */ }
    void tell();
    // Keeps this page for when there is no signal (public/sw.js).
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    const back = () => void tell();
    // Written from the conversation, in another page.
    const other = () => { const found = storedList(who); if (JSON.stringify(found) !== JSON.stringify(now.current)) { now.current = found; setStored(found); } };
    window.addEventListener('online', back);
    window.addEventListener('storage', other);
    return () => { window.removeEventListener('online', back); window.removeEventListener('storage', other); clearTimeout(timer.current); void lock.current?.release(); hush(); };
  }, [tell, who, country]);
  useEffect(() => whenVoices(locale, setVoices), [locale]);

  /** The screen stays on while they are shopping, and not before. */
  const stayOn = async () => {
    const locks = (navigator as { wakeLock?: { request: (what: 'screen') => Promise<Lock> } }).wakeLock;
    if (locks && !lock.current) lock.current = await locks.request('screen').catch(() => null);
  };
  const set = (what: string, next: Partial<Thing>) => ({ ...stored.list, things: things.map((thing) => (thing.what === what ? { ...thing, ...next } : thing)) });
  const cross = (thing: Thing) => { void stayOn(); if (navigator.vibrate && !thing.done) navigator.vibrate(12); moving(() => change(set(thing.what, { done: thing.done ? undefined : true }))); };
  const remove = (what: string) => moving(() => change({ ...stored.list, things: things.filter((thing) => thing.what !== what) }));

  const say = (text: string) => {
    const order = listIn(text, true) ?? listIn(`la lista: ${text}`, true);
    if (order && order.how !== 'show') moving(() => change(applyList(now.current.list, order).list));
  };
  const add = (event: FormEvent) => { event.preventDefault(); if (draft.trim()) { say(draft); setDraft(''); } };
  const { can, hearing, trouble, start, finish } = useListening({ locale, country, onHeard: say });

  // In the money of where they live; with none known, in that of the prices they chose.
  const theirs = official.find((one) => one.country === chosen && (!money || one.currency === money));
  const coin = money ?? theirs?.currency;
  const about = theirs ? estimate(things, theirs.prices) : null;
  const near = (thing: Thing) => { const known = theirs && !thing.price && !thing.done ? priceOf(thing.what, theirs.prices) : null; return known ? amount(rounded((known.price.amount * known.times) / 100)) : null; };
  const choose = (next: string) => { setChosen(next); try { localStorage.setItem(COUNTRY, next); } catch { /* Not kept. */ } };
  const amount = (value: number) => new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-NI', coin ? { style: 'currency', currency: coin, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: 2 } : { maximumFractionDigits: 2 }).format(value);
  const [left, done] = [things.filter((thing) => !thing.done), things.filter((thing) => thing.done)];
  const [sum, spent] = [total(things), total(things, true)];
  const again = usual(stored.list);
  const share = `https://wa.me/?text=${encodeURIComponent([`*${words.title}*`, ...left.map((thing) => `☐ ${thing.what}`), ...done.map((thing) => `☑ ${thing.what}`)].join('\n'))}`;
  const aloud = () => { if (reading) { hush(); setReading(false); return; } wake(); setReading(true); speak(left.length ? [words.left, ...left.map((thing) => `${thing.what}.`)] : [words.all], locale, () => setReading(false)); };

  const row = (thing: Thing) => (
    <li key={thing.what} className={thing.done ? 'li-row is-done' : 'li-row'} style={{ viewTransitionName: `li-${things.indexOf(thing)}-${thing.what.length}` }}>
      <button type="button" className="li-tick" role="checkbox" aria-checked={Boolean(thing.done)} onClick={() => cross(thing)}>
        <svg viewBox="0 0 28 28" width="30" height="30" aria-hidden="true"><rect x="2" y="2" width="24" height="24" rx="7" /><path d="m7.5 14.5 4.5 4.5 9-10" pathLength="1" /></svg>
        <span>{thing.what}</span>
      </button>
      {pricing === thing.what ? (
        <input
          className="li-cost" inputMode="decimal" autoFocus defaultValue={thing.price ?? ''} aria-label={`${words.price}: ${thing.what}`}
          onBlur={(event) => { const value = Number(event.target.value.replaceAll(',', '')); setPricing(null); change(set(thing.what, { price: value > 0 ? Math.round(value * 100) / 100 : undefined })); }}
          onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
        />
      ) : <button type="button" className={thing.price ? 'li-cost has' : near(thing) ? 'li-cost is-near' : 'li-cost'} onClick={() => setPricing(thing.what)} aria-label={`${words.price}: ${thing.what}${thing.price ? `, ${amount(thing.price)}` : near(thing) ? `, ${costs.near} ${near(thing)}` : ''}`}>{thing.price ? amount(thing.price) : near(thing) ? <><i aria-hidden="true">≈ </i>{near(thing)}</> : words.price}</button>}
      <button type="button" className="li-gone" onClick={() => remove(thing.what)} aria-label={`${words.remove}: ${thing.what}`}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
    </li>
  );

  return (
    <div className="li">
      <header className="li-head">
        <h1>{words.title}</h1>
        {things.length ? <p className="li-count" aria-live="polite"><b>{done.length}</b> / {things.length}</p> : null}
        <i aria-hidden="true" className="li-bar" style={{ transform: `scaleX(${things.length ? done.length / things.length : 0})` }} />
      </header>
      {ready && !things.length ? <p className="li-lead">{words.lead}</p> : null}

      <form className={hearing === null ? 'li-add' : 'li-add is-hearing'} onSubmit={add}>
        <input value={hearing ?? draft} readOnly={hearing !== null} maxLength={LONGEST} placeholder={hearing === null ? words.placeholder : words.listening} aria-label={words.add} enterKeyHint="done" autoComplete="off" onChange={(event) => setDraft(event.target.value)} />
        {can && !draft.trim() ? (
          <button type="button" aria-pressed={hearing !== null} aria-label={hearing === null ? words.talk : words.stop} onClick={() => { if (hearing === null) { hush(); start(); } else finish(); }}>
            {hearing === null ? <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></svg> : <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>}
          </button>
        ) : <button type="submit" disabled={!draft.trim()} aria-label={words.add}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>}
      </form>
      {trouble ? <p className="li-note" role="alert">{words[trouble]}</p> : null}
      {again.length ? <p className="li-usual"><span>{words.usual}</span>{again.map((what) => <button key={what} type="button" onClick={() => moving(() => change(applyList(now.current.list, { how: 'add', things: [{ what }] }).list))}>{what}</button>)}</p> : null}

      {left.length ? <ul className="li-list" aria-label={words.left}>{left.map((thing) => row(thing))}</ul> : things.length ? <p className="li-all">{words.all}</p> : null}
      {done.length ? <><h2>{words.done}</h2><ul className="li-list">{done.map((thing) => row(thing))}</ul></> : null}

      {sum ? <dl className="li-sum">{spent && spent !== sum ? <div><dt>{words.spent}</dt><dd>{amount(spent)}</dd></div> : null}<div><dt>{words.total}</dt><dd>{amount(sum)}</dd></div></dl> : null}
      {left.length && official.length ? (
        <section className="li-about">
          {about ? <p className="li-spend" aria-live="polite">{costs.page} <b>{amount(rounded(about.total / 100))}</b></p> : null}
          {about && theirs ? <p>{[costs.official.replace('{month}', theirs.month), about.counted < about.all ? costs.of.replace('{counted}', String(about.counted)).replace('{all}', String(about.all)) : '', about.guessed ? costs.one : ''].filter(Boolean).join(' ')}</p> : null}
          {country ? null : <label>{costs.country} <select value={chosen} onChange={(event) => choose(event.target.value)}><option value="">…</option>{official.map((one) => <option key={one.country} value={one.country}>{one.name}</option>)}</select></label>}
        </section>
      ) : null}
      {things.length ? (
        <p className="li-do">
          <a href={share} target="_blank" rel="noopener">{words.share}</a>
          {voices ? <button type="button" aria-pressed={reading} onClick={aloud}>{reading ? words.quiet : words.read}</button> : null}
          {done.length ? <button type="button" onClick={() => moving(() => change(applyList(now.current.list, { how: 'tidy' }).list))}>{words.tidy}</button> : null}
        </p>
      ) : null}
      <p className="li-note" role="status">{away ? words.offline : member ? words.kept : words.keptHere}</p>
    </div>
  );
}
