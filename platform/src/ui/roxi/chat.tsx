'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { Reply } from '@/server/domains/roxi/writing/reply';

/**
 * Writing to Roxi. What the person writes stays in this tab (sessionStorage), so that they can open a guide and come
 * back to where they were, and it goes when they close it. The server is sent their last messages each time and keeps none.
 */
export type ChatWords = Record<'title' | 'lead' | 'placeholder' | 'send' | 'you' | 'thinking' | 'clear' | 'private' | 'failed' | 'again' | 'tooMany' | 'program' | 'guides' | 'openPaper' | 'call' | 'official' | 'sources' | 'office', string>;
type Turn = { text: string; reply?: Reply; failed?: 'failed' | 'tooMany' };
type Kept = { turns: Turn[]; country?: string };

const KEY = 'yavaya.roxi.chat';
const SENT = 14;
const KEPT = 60;
const LONGEST = 600;
/** Quicker than this, "she is thinking" would only blink. */
const SHOW_THINKING_AFTER = 350;
const NOTHING: Kept = { turns: [] };

function read(): Kept {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Kept | null;
    return Array.isArray(kept?.turns) ? kept : NOTHING;
  } catch { return NOTHING; }
}
const keep = (kept: Kept): void => { try { sessionStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* It still works until the page is closed. */ } };
/** What is not a digit. Matches "-" in "2222-2115"; rejects "2". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CD */
const NOT_DIGITS = /\D/g;
const dial = (number: string) => `tel:${number.replace(NOT_DIGITS, '')}`;
const host = (url: string) => { try { return new URL(url).hostname.replace('www.', ''); } catch { return url; } };
/** What came after the "#" of the address: it never reaches a server, so nobody's question ends in a log. */
const fromAddress = (): string => new URLSearchParams(window.location.hash.slice(1)).get('di')?.trim().slice(0, LONGEST) ?? '';

export function Chat({ words, hello, starters }: { words: ChatWords; hello: readonly string[]; starters: readonly string[] }) {
  const [{ turns, country }, setKept] = useState<Kept>(NOTHING);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const busy = useRef(false);
  const latest = useRef<HTMLLIElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const state = useRef<Kept>(NOTHING);
  const change = useCallback((next: Kept) => { state.current = next; keep(next); setKept(next); }, []);

  const send = useCallback(async (said: string) => {
    const text = said.trim().slice(0, LONGEST);
    if (!text || busy.current) return;
    busy.current = true;
    // A message that failed is sent again in its own place.
    const before = state.current.turns.filter((turn) => !turn.failed);
    const asked: Turn = { text };
    change({ ...state.current, turns: [...before, asked].slice(-KEPT) });
    setDraft('');
    const slow = setTimeout(() => setThinking(true), SHOW_THINKING_AFTER);
    let answer: Turn;
    let where = state.current.country;
    try {
      const response = await fetch('/api/roxi/write', {
        method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({ messages: [...before.map((turn) => turn.text), text].slice(-SENT), ...(where ? { country: where } : {}), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      const body = (await response.json()) as Reply & { ok: boolean; country?: string };
      if (body.ok) { answer = { text, reply: body }; where = body.country ?? where; } else answer = { text, failed: response.status === 429 ? 'tooMany' : 'failed' };
    } catch { answer = { text, failed: 'failed' }; }
    clearTimeout(slow);
    setThinking(false);
    busy.current = false;
    change({ turns: [...before, answer].slice(-KEPT), ...(where ? { country: where } : {}) });
  }, [change]);

  useEffect(() => {
    const kept = read();
    state.current = kept;
    setKept(kept);
    const asked = fromAddress();
    if (!asked) return;
    window.history.replaceState(null, '', window.location.pathname);
    void send(asked);
  }, [send]);

  const count = turns.length;
  const answered = Boolean(turns[count - 1]?.reply);
  // What they asked goes to the top, so that a long answer is read from its beginning.
  useEffect(() => { if (count) latest.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, [count, answered]);

  const submit = (event: FormEvent) => { event.preventDefault(); void send(draft); };
  const onKey = (event: KeyboardEvent) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(draft); } };
  const press = (chip: string) => { void send(chip); };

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
        </div>
      </header>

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
                {turn.reply ? <Answer reply={turn.reply} words={words} press={last ? press : undefined} /> : turn.failed ? (
                  <div className="wr-hers" role="alert">
                    <p>{words[turn.failed]}</p>
                    <p className="wr-chips"><button type="button" onClick={() => press(turn.text)}>{words.again}</button></p>
                  </div>
                ) : thinking ? <p className="wr-wait" role="status"><i aria-hidden="true" /><span className="sr-only">{words.thinking}</span></p> : null}
              </li>
            );
          })}
        </ol>

        <form className="wr-box" onSubmit={submit}>
          <textarea ref={box} value={draft} rows={1} maxLength={LONGEST} placeholder={words.placeholder} aria-label={words.placeholder} enterKeyHint="send" autoComplete="off" onChange={(event) => setDraft(event.target.value)} onKeyDown={onKey} />
          <button type="submit" disabled={!draft.trim()} aria-label={words.send}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </form>
        <p className="wr-note">
          {words.private} {words.program}
          {count ? <button type="button" onClick={() => { change(NOTHING); box.current?.focus(); }}>{words.clear}</button> : null}
        </p>
      </div>
    </div>
  );
}

const Chips = ({ chips, press }: { chips: readonly string[]; press: (chip: string) => void }) => (
  <p className="wr-chips">{chips.map((chip) => <button key={chip} type="button" onClick={() => press(chip)}>{chip}</button>)}</p>
);

/** What she answers. Everything in it was looked up, worked out or read on the server. */
function Answer({ reply, words, press }: { reply: Reply; words: ChatWords; press?: (chip: string) => void }) {
  const { lines, big, sum, guide, facts, factsFirst, found, phones, everywhere, links, chips } = reply;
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
      {lines.map((line, i) => <p key={line} className={big && i === 0 ? 'wr-first' : undefined}>{line}</p>)}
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
      {found ? (
        <ul className="wr-found">
          {found.map((item) => (
            <li key={item.url}><a href={item.url}>{item.image ? <img src={item.image} alt="" width={72} height={72} loading="lazy" decoding="async" /> : null}<b>{item.title}</b> <span>{item.detail}</span></a></li>
          ))}
        </ul>
      ) : null}
      {chips.length && press ? <Chips chips={chips} press={press} /> : null}
      {links.length ? <p className="wr-links">{links.map((link) => <a key={link.href} className={link.strong ? 'rx-cta' : undefined} href={link.href}>{link.label}</a>)}</p> : null}
    </div>
  );
}
