'use client';

import { useEffect, useId, useState } from 'react';

/**
 * Where somebody is in a guide. A passport takes a week and three offices, so
 * the steps can be ticked, and the shelf shows what was left half done. It is
 * kept on their own telephone and never sent: what somebody is dealing with
 * (a debt, a dismissal) is theirs.
 */
const KEY = 'yv.guias.pasos';
type Kept = Record<string, { done: number[]; of: number; at: number }>;
/** Older than this, it is no longer being done. */
const OLD = 90 * 86_400_000;
const SHOWN = 3;

function read(): Kept {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown;
    return kept && typeof kept === 'object' ? (kept as Kept) : {};
  } catch {
    return {};
  }
}
/** A window that keeps nothing still ticks, until it is closed. */
const write = (kept: Kept): void => { try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* Not kept. */ } };

type StepWords = { keepsPlace: string; finished: string; again: string; progress: readonly string[] };

export function Steps({ id, steps, words }: { id: string; steps: readonly string[]; words: StepWords }) {
  const [done, setDone] = useState<number[]>([]);
  useEffect(() => setDone((read()[id]?.done ?? []).filter((i) => i < steps.length)), [id, steps.length]);
  const keep = (next: number[]) => {
    setDone(next);
    const { [id]: _, ...others } = read();
    write(next.length ? { ...others, [id]: { done: next, of: steps.length, at: Date.now() } } : others);
  };
  const all = done.length === steps.length;
  return (
    <>
      <p className="gp-say" role="status">{done.length === 0 ? words.keepsPlace : all ? words.finished : words.progress[done.length]}</p>
      <ol className="gp-steps">
        {steps.map((step, i) => (
          <li key={step}>
            <label>
              <input type="checkbox" checked={done.includes(i)} onChange={(event) => keep(event.target.checked ? [...done, i].sort((a, b) => a - b) : done.filter((one) => one !== i))} />
              <i aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 12.5 10 17.5 19.5 7" pathLength={1} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg><b>{i + 1}</b></i>
              <span>{step}</span>
            </label>
          </li>
        ))}
      </ol>
      {done.length ? <button type="button" className="gp-again" onClick={() => keep([])}>{words.again}</button> : null}
    </>
  );
}

/** What was left half done, the latest first. Draws nothing when there is none. */
export function Resume({ title, titles, progress }: { title: string; titles: Record<string, string>; progress: string }) {
  const [left, setLeft] = useState<Array<{ id: string; done: number; of: number }>>([]);
  useEffect(() => {
    setLeft(Object.entries(read())
      .filter(([id, { done, of, at }]) => titles[id] && Array.isArray(done) && done.length < of && Date.now() - at < OLD)
      .sort(([, a], [, b]) => b.at - a.at).slice(0, SHOWN)
      .map(([id, { done, of }]) => ({ id, done: done.length, of })));
  }, [titles]);
  if (left.length === 0) return null;
  return (
    <section className="gg-found gp-left">
      <h2>{title}</h2>
      <div className="gg-grid">
        {left.map(({ id, done, of }) => (
          <a key={id} className="gg-link" href={`/roxi/guias/${id}#pasos`}>
            <b>{titles[id]}</b>
            <span>{progress.replace('{done}', String(done)).replace('{of}', String(of))}</span>
            <i aria-hidden="true"><u style={{ transform: `scaleX(${done / of})` }} /></i>
          </a>
        ))}
      </div>
    </section>
  );
}

type RemindWords = { remind: string; when: string; roxi: string; calendar: string };
/** In the morning, when offices are open. */
const HOUR = '09:00';

/** A day to come back to it: Roxi tells a member, and anybody else puts it in their own calendar. */
export function Remind({ title, page, member, action, words }: { title: string; page: string; member: boolean; action: (form: FormData) => Promise<void>; words: RemindWords }) {
  const id = useId();
  const [day, setDay] = useState('');
  const [offset, setOffset] = useState('0');
  useEffect(() => setOffset(String(new Date().getTimezoneOffset())), []);
  // A whole day, so that no time zone can move it. Google Calendar's own address for a new event.
  const plain = day.replaceAll('-', '');
  const next = day ? new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10).replaceAll('-', '') : '';
  const calendar = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${plain}/${next}`, details: page }).toString()}`;
  return (
    <details className="gp-remind">
      <summary>{words.remind}</summary>
      <form action={member ? action : undefined} onSubmit={member ? undefined : (event) => event.preventDefault()}>
        <p className="gc-field">
          <label htmlFor={id}>{words.when}</label>
          <input id={id} type="date" required value={day} onChange={(event) => setDay(event.target.value)} />
        </p>
        {member ? (
          <>
            <input type="hidden" name="kind" value="reminder" />
            <input type="hidden" name="title" value={title} />
            <input type="hidden" name="detail" value={page} />
            <input type="hidden" name="due" value={day ? `${day}T${HOUR}` : ''} />
            <input type="hidden" name="offset" value={offset} />
            <button type="submit" className="rx-cta" disabled={!day}>{words.roxi}</button>
          </>
        ) : day ? <a className="rx-cta" href={calendar} target="_blank" rel="noopener">{words.calendar}</a> : null}
      </form>
    </details>
  );
}
