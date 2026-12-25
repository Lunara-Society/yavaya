'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { Reply } from '@/server/domains/roxi/writing/reply';
import { PhoneAlerts, type AlertWords } from '@/ui/alerts/phone-alerts';
import { hush, speak, toSay, wake, whenVoices } from './aloud';
import { Install } from './install';
import { storeAnswer, storedList } from './list-store';
import { useListening } from './listening';

/** The conversation with free hands. Rarely the first thing somebody does, so it comes when they ask for it. */
const Stage = dynamic(() => import('./stage').then((module) => module.Stage), { ssr: false });

/**
 * Writing to Roxi. What the person writes stays in this tab (sessionStorage), so that they can open a guide and come
 * back to where they were, and it goes when they close it. The server is sent their last messages each time and keeps none.
 */
export type ChatWords = Record<'title' | 'lead' | 'placeholder' | 'send' | 'you' | 'thinking' | 'clear' | 'private' | 'failed' | 'again' | 'tooMany' | 'program' | 'guides' | 'openPaper' | 'call' | 'official' | 'sources' | 'office' | 'talk' | 'listening' | 'stop' | 'hear' | 'quiet' | 'blocked' | 'unheard' | 'voices' | 'free' | 'freeLead' | 'example' | 'press' | 'close' | 'see' | 'install' | 'installApple', string>;
/** `id` names the message: sent twice by a bad connection, it is written once in their notebook. */
type Turn = { text: string; id?: string; reply?: Reply; failed?: 'failed' | 'tooMany' };
type Kept = { turns: Turn[]; country?: string };

const KEY = 'yavaya.roxi.chat';
const SENT = 14;
const KEPT = 60;
/** A message that they were sent, pasted here, may be long. */
const LONGEST = 2000;
/** Quicker than this, "she is thinking" would only blink. */
const SHOW_THINKING_AFTER = 350;
const NOTHING: Kept = { turns: [] };

function kept(): Kept {
  try {
    const found = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Kept | null;
    return Array.isArray(found?.turns) ? found : NOTHING;
  } catch { return NOTHING; }
}
const keep = (kept: Kept): void => { try { sessionStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* It still works until the page is closed. */ } };
/** What is not a digit. Matches "-" in "2222-2115"; rejects "2". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CD */
const NOT_DIGITS = /\D/g;
const dial = (number: string) => `tel:${number.replace(NOT_DIGITS, '')}`;
const host = (url: string) => { try { return new URL(url).hostname.replace('www.', ''); } catch { return url; } };
/** What came after the "#" of the address: it never reaches a server, so nobody's question ends in a log. */
const fromAddress = (): string => new URLSearchParams(window.location.hash.slice(1)).get('di')?.trim().slice(0, LONGEST) ?? '';

/** Does she wait for an answer? Then the microphone opens again. */
const waits = (reply: Reply): boolean => reply.chips.length > 0 || Boolean(reply.lines[reply.lines.length - 1]?.trim().endsWith('?'));

export function Chat({ words, locale, home, hello, starters, examples, alerts, who }: { /** A member, whose shopping list is on the server and not only here (list-store.ts). */ who?: string; words: ChatWords; /** Where telephones can ring, and there is somebody to ring. */ alerts?: AlertWords; locale: string; /** Where a member lives. */ home?: string; hello: readonly string[]; starters: readonly string[]; /** What can be said out loud with free hands. */ examples: readonly string[] }) {
  const [{ turns, country }, setKept] = useState<Kept>(NOTHING);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const busy = useRef(false);
  const latest = useRef<HTMLLIElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const state = useRef<Kept>(NOTHING);
  /** Which answer is being read, by its place; null in silence. */
  const [reading, setReading] = useState<number | null>(null);
  const [voices, setVoices] = useState(false);
  /** They are talking and not writing. */
  const byVoice = useRef(false);
  /** With free hands she listens again after every answer, and not only after a question. */
  const [stage, setStage] = useState(false);
  const free = useRef(false);
  const [asking, setAsking] = useState(false);
  /** What she is saying right now, and a beat for each word that is heard or said: the light of her Halo follows them. */
  const [saying, setSaying] = useState('');
  const beat = useRef(0);
  const listen = useRef<() => void>(() => {});
  const change = useCallback((next: Kept) => { state.current = next; keep(next); setKept(next); }, []);

  const read = useCallback((reply: Reply, at: number, then?: () => void) => {
    setReading(at);
    const pieces = toSay(reply, { locale, country: state.current.country ?? home });
    speak(pieces, locale, () => { setReading((now) => (now === at ? null : now)); then?.(); }, { piece: (i) => { setSaying(pieces[i] ?? ''); beat.current = performance.now(); }, word: () => { beat.current = performance.now(); } });
  }, [locale, home]);
  const quiet = useCallback(() => { byVoice.current = false; hush(); setReading(null); }, []);

  const send = useCallback(async (said: string) => {
    const text = said.trim().slice(0, LONGEST);
    if (!text || busy.current) return;
    busy.current = true;
    hush();
    setReading(null);
    // A message that failed is sent again in its own place, with its own name.
    const before = state.current.turns.filter((turn) => !turn.failed);
    const id = state.current.turns.find((turn) => turn.failed && turn.text === text)?.id ?? crypto.randomUUID();
    const asked: Turn = { text, id };
    change({ ...state.current, turns: [...before, asked].slice(-KEPT) });
    setDraft('');
    setAsking(true);
    const slow = setTimeout(() => setThinking(true), SHOW_THINKING_AFTER);
    let answer: Turn;
    let where = state.current.country;
    try {
      const response = await fetch('/api/roxi/write', {
        method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({ messages: [...before.map((turn) => turn.text), text].slice(-SENT), id, ...(where ? { country: where } : {}), ...(who ? {} : { list: storedList().list }), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      const body = (await response.json()) as Reply & { ok: boolean; country?: string };
      if (body.ok) { answer = { text, id, reply: body }; if (body.list) storeAnswer(body.list, who); where = body.country ?? where; } else answer = { text, id, failed: response.status === 429 ? 'tooMany' : 'failed' };
    } catch { answer = { text, id, failed: 'failed' }; }
    clearTimeout(slow);
    setThinking(false);
    setAsking(false);
    busy.current = false;
    change({ turns: [...before, answer].slice(-KEPT), ...(where ? { country: where } : {}) });
    if (!byVoice.current) return;
    const { reply } = answer;
    if (reply) read(reply, state.current.turns.length - 1, () => { if (byVoice.current && (free.current || waits(reply))) listen.current(); });
    else byVoice.current = false;
  }, [change, read, who]);

  const { can, hearing, trouble, start, finish, drop } = useListening({ locale, country: country ?? home, onHeard: (said) => { void send(said); } });
  useEffect(() => { listen.current = start; }, [start]);
  // Nobody spoke: she stops waiting, and they press again when they want.
  useEffect(() => { if (trouble) byVoice.current = false; }, [trouble]);
  useEffect(() => whenVoices(locale, setVoices), [locale]);
  useEffect(() => hush, []);
  useEffect(() => { if (hearing) beat.current = performance.now(); }, [hearing]);
  const leave = useCallback(() => { free.current = false; setStage(false); quiet(); drop(); }, [quiet, drop]);
  const speakUp = () => { hush(); setReading(null); wake(); byVoice.current = true; setDraft(''); start(); };

  useEffect(() => {
    const before = kept();
    state.current = before;
    setKept(before);
    const asked = fromAddress();
    if (!asked) return;
    window.history.replaceState(null, '', window.location.pathname);
    void send(asked);
  }, [send]);

  const count = turns.length;
  const answered = Boolean(turns[count - 1]?.reply);
  // What they asked goes to the top, so that a long answer is read from its beginning.
  useEffect(() => { if (count) latest.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, [count, answered]);

  const submit = (event: FormEvent) => { event.preventDefault(); quiet(); void send(draft); };
  const onKey = (event: KeyboardEvent) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); quiet(); void send(draft); } };
  // A button pressed in the middle of a spoken conversation is one more answer: it goes on out loud.
  const press = (chip: string) => { drop(); void send(chip); };

  return (
    <div className="wr">
      <header className="wr-head">
        <picture>
          <source media="(max-width: 979px)" srcSet="/roxi/roxi-face-434.webp" />
          <img src="/roxi/roxi-portrait-720.webp" alt="" width={720} height={800} decoding="async" />
        </picture>
        <div>
          <h1>{words.title}</h1>
          <p>{words.lead}</p>
          {can && voices ? <button type="button" className="wr-free" onClick={() => { free.current = true; setStage(true); speakUp(); }}>{/* Her Halo, still. */}<img src="/roxi/halo-mark.svg" alt="" width={34} height={34} /><span>{words.free}</span></button> : null}
        </div>
      </header>
      {stage ? <Stage words={words} hearing={hearing} asking={asking} saying={reading === null ? null : saying} trouble={trouble} last={turns[count - 1]} examples={examples} beat={beat} press={press} talk={() => (hearing === null ? speakUp() : finish())} hush={() => { hush(); setReading(null); }} leave={leave} /> : null}

      <div className="wr-talk">
        <ol className="wr-log" aria-live="polite">
          <li className="wr-turn">
            <div className="wr-hers">
              {hello.map((line, i) => <p key={line} className={i === 0 ? 'wr-first' : undefined}>{line}</p>)}
              {count === 0 ? <Chips chips={starters} press={press} /> : null}
            </div>
          </li>
          {turns.map((turn, i) => {
            const last = i === count - 1;
            return (
              <li key={i} ref={last ? latest : undefined} className={last ? 'wr-turn is-last' : 'wr-turn'}>
                <p className="wr-mine"><span className="sr-only">{words.you}: </span>{turn.text}</p>
                {turn.reply ? <Answer reply={turn.reply} words={words} press={last ? press : undefined} alerts={last ? alerts : undefined} aloud={voices ? { on: reading === i, toggle: () => (reading === i ? quiet() : read(turn.reply!, i)) } : undefined} /> : turn.failed ? (
                  <div className="wr-hers" role="alert">
                    <p>{words[turn.failed]}</p>
                    <p className="wr-chips"><button type="button" onClick={() => press(turn.text)}>{words.again}</button></p>
                  </div>
                ) : thinking ? <p className="wr-wait" role="status"><i aria-hidden="true" /><span className="sr-only">{words.thinking}</span></p> : null}
              </li>
            );
          })}
        </ol>

        <form className={hearing === null ? 'wr-box' : 'wr-box is-hearing'} onSubmit={submit}>
          <textarea
            ref={box} value={hearing ?? draft} rows={1} maxLength={LONGEST} readOnly={hearing !== null} placeholder={hearing === null ? words.placeholder : words.listening} aria-label={words.placeholder} enterKeyHint="send" autoComplete="off"
            onFocus={() => { if (hearing !== null) { byVoice.current = false; drop(); } }} onChange={(event) => { if (byVoice.current) quiet(); setDraft(event.target.value); }} onKeyDown={onKey}
          />
          {can && !draft.trim() ? (
            <button type="button" className="wr-mic" aria-pressed={hearing !== null} aria-label={hearing === null ? words.talk : words.stop} onClick={() => (hearing === null ? speakUp() : finish())}>
              {hearing === null
                ? <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></svg>
                : <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>}
            </button>
          ) : (
            <button type="submit" disabled={!draft.trim()} aria-label={words.send}>
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          )}
          {hearing === null ? null : <i className="wr-heard" aria-hidden="true" />}
        </form>
        {trouble ? <p className="wr-trouble" role="alert">{words[trouble]}</p> : null}
        <p className="wr-note">
          {words.private} {words.program}{can || voices ? ` ${words.voices}` : ''}
          {count ? <button type="button" onClick={() => { quiet(); drop(); change(NOTHING); box.current?.focus(); }}>{words.clear}</button> : null}
          <Install words={words} />
        </p>
      </div>
    </div>
  );
}

const Chips = ({ chips, press }: { chips: readonly string[]; press: (chip: string) => void }) => (
  <p className="wr-chips">{chips.map((chip) => <button key={chip} type="button" onClick={() => press(chip)}>{chip}</button>)}</p>
);

/** What she answers. Everything in it was looked up, worked out or read on the server. */
function Answer({ reply, words, press, aloud, alerts }: { reply: Reply; words: ChatWords; alerts?: AlertWords; press?: (chip: string) => void; aloud?: { on: boolean; toggle: () => void } }) {
  const { lines, big, tone, sum, guide, facts, factsFirst, found, ad, rows, small, phones, everywhere, links, chips } = reply;
  const said = lines.map((line, i) => <p key={line} className={big && i === 0 ? 'wr-first' : undefined}>{line}</p>);
  const steps = guide ? <section key="steps" className="wr-guide"><h2>{guide.title}</h2><ol>{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol></section> : null;
  const known = facts?.map((block) => (
      <section key={block.title} className="wr-fact">
        <h3>{block.title}</h3>
        {block.phones ? <p className="wr-phones">{block.phones.map((phone) => <a key={phone.label} href={phone.link ?? dial(phone.number)}><span>{phone.label}</span> <b>{phone.number}</b></a>)}</p> : null}
        {block.prices?.length ? <dl>{block.prices.map((price) => <div key={price.label}><dt>{price.label}</dt><dd>{price.amount}</dd></div>)}</dl> : null}
        {block.lines.length > 1 ? <ul>{block.lines.map((line) => <li key={line}>{line}</li>)}</ul> : block.lines.map((line) => <p key={line}>{line}</p>)}
        {block.web ? <p><a href={block.web} rel="noopener">{words.official}: {host(block.web)}</a></p> : null}
        {block.note ? <p className="wr-small">{block.note}</p> : null}
        {block.sources.length ? <p className="wr-small">{words.sources}: {block.sources.map((source, i) => <span key={source}>{i ? ', ' : ''}<a href={source} rel="noopener nofollow">{host(source)}</a></span>)}</p> : null}
      </section>
    ));
  return (
    <div className="wr-hers">
      {tone ? (
        <section className={`wr-warn is-${tone}`}>
          {/* A stop sign and a warning triangle: known by their shape, for whoever does not see the colour. */}
          <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">{tone === 'stop' ? <><path d="M15.7 4h16.6L44 15.7v16.6L32.3 44H15.7L4 32.3V15.7z" /><path d="M24 13v14M24 34.2v.6" /></> : <><path d="M24 5 45 42H3z" /><path d="M24 18v11M24 35.4v.6" /></>}</svg>
          {said}
        </section>
      ) : said}
      {phones ? <p className="wr-phones">{phones.map((phone) => <a key={phone.label} href={dial(phone.number)}><span>{phone.label}</span> <b>{phone.number}</b></a>)}</p> : null}
      {everywhere ? <ul className="wr-list">{everywhere.map((line) => <li key={line}>{line}</li>)}</ul> : null}
      {sum ? (
        <section className="wr-sum">
          <h2>{sum.answer.headline}</h2>
          {sum.answer.details.map((detail) => <p key={detail}>{detail}</p>)}
          {[...(sum.answer.bars ?? []).map((bar) => ({ ...bar, small: '' })), ...sum.answer.lines.map((line) => ({ label: line.label, amount: line.amount, share: line.share, gold: true, small: [line.due, ...line.notes, line.law].filter(Boolean).join(' · ') }))].map((bar) => (
            <div key={bar.label} className={bar.gold ? 'wr-bar is-gold' : 'wr-bar'}>
              <span>{bar.label}</span> <b>{bar.amount}</b>
              <i aria-hidden="true" style={{ transform: `scaleX(${Math.max(0.02, bar.share)})` }} />
              {bar.small ? <small>{bar.small}</small> : null}
            </div>
          ))}
          {sum.answer.estimate ? <p className="wr-small">{sum.answer.estimate}</p> : null}
          {sum.answer.office?.phone ? <p className="wr-phones"><a href={dial(sum.answer.office.phone)}><span>{words.office}: {sum.answer.office.name}</span> <b>{sum.answer.office.phone}</b></a></p> : null}
          <ul className="wr-used">{sum.used.map((line) => <li key={line}>{line}</li>)}</ul>
        </section>
      ) : null}
      {sum?.after.map((line) => <p key={line}>{line}</p>)}
      {factsFirst ? [known, steps] : [steps, known]}
      {ad ? <section className="wr-ad"><h2>{ad.title}</h2><p className="wr-price">{ad.price}</p><p className="wr-small">{ad.facts}</p><p>{ad.text}</p></section> : null}
      {rows ? (
        <dl className="wr-rows">
          {rows.map((row, i) => <div key={`${row.label}${i}`}><dt>{row.label}</dt><dd>{row.amount}</dd>{row.link ? <dd className="wr-remind"><a href={row.link.href} target="_blank" rel="noopener">{row.link.label}</a></dd> : null}</div>)}
        </dl>
      ) : null}
      {reply.list?.things.length ? <ul className="wr-list is-things">{reply.list.things.map((thing) => <li key={thing.what} className={thing.done ? 'is-done' : undefined}>{thing.what}</li>)}</ul> : null}
      {small ? <p className="wr-small">{small}</p> : null}
      {found ? (
        <ul className="wr-found">
          {found.map((item) => (
            <li key={item.url}><a href={item.url}>{item.image ? <img src={item.image} alt="" width={72} height={72} loading="lazy" decoding="async" /> : null}<b>{item.title}</b> <span>{item.detail}</span></a></li>
          ))}
        </ul>
      ) : null}
      {reply.alert && alerts ? <PhoneAlerts words={alerts} brief /> : null}
      {reply.asks && press ? <p>{reply.asks}</p> : null}
      {chips.length && press ? <Chips chips={chips} press={press} /> : null}
      {links.length || aloud ? (
        <p className="wr-links">
          {links.map((link) => <a key={link.href} className={link.strong ? 'rx-cta' : undefined} href={link.href}>{link.label}</a>)}
          {aloud ? (
            <button type="button" className="wr-hear" aria-pressed={aloud.on} onClick={aloud.toggle}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />{aloud.on ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11" />}</svg>
              {aloud.on ? words.quiet : words.hear}
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
