'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { ReturnId, ReturnWhen } from '@/server/domains/roxi/guides/returning';
import { LIGHTS, Street } from './street';

/** A step as it is read, already in their language. */
export type Shown = { id: ReturnId; when: ReturnWhen; name: string; what: string; know?: string; phones: ReadonlyArray<{ label: string; href: string }>; web?: string; sources: ReadonlyArray<{ href: string; host: string }> };
export type StepWords = { when: Record<ReturnWhen, string>; done: string; web: string; sources: string; changed: string; drawn: string; lights: string; finished: string; kept: string; /** "Llevas 2 de 5", by how many are done. */ counts: readonly string[] };

const KEY = 'yavaya-volvi-1';
const DAYS = ['today', 'week', 'month'] as const;
type Kept = Partial<Record<string, string[]>>;
const kept = (): Kept => { try { const all: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return all && typeof all === 'object' ? (all as Kept) : {}; } catch { return {}; } };

export function StepBody({ step, words }: { step: Shown; words: Pick<StepWords, 'web' | 'sources' | 'changed'> }) {
  const { what, know, phones, web, sources } = step;
  return (
    <>
      <p>{what}</p>
      {know ? <p className="vp-know"><b>{words.changed}:</b> {know}</p> : null}
      {phones.length || web ? <p className="vp-do">{phones.map(({ label, href }, i) => <a key={href} className={i === 0 ? 'is-main' : undefined} href={href} rel="noopener">{label}</a>)}{web ? <a className={phones.length ? undefined : 'is-main'} href={web} rel="noopener">{words.web}</a> : null}</p> : null}
      <details><summary>{words.sources}</summary><ul>{sources.map(({ href, host }) => <li key={href}><a href={href} rel="noopener nofollow">{host}</a></li>)}</ul></details>
    </>
  );
}

/** The first day, the week and the month (docs/roxi/RETURN.md). What is ticked stays on this telephone: nobody else needs to know that they came back. */
export function Steps({ country, steps, words, children }: { country: string; steps: readonly Shown[]; words: StepWords; /** What to be careful with, before the first step. */ children: ReactNode }) {
  const [done, setDone] = useState<readonly string[]>([]);
  useEffect(() => { const mine = kept()[country]; setDone(Array.isArray(mine) ? mine.filter((id) => steps.some((step) => step.id === id)) : []); }, [country, steps]);
  const tick = (id: string) => {
    const next = done.includes(id) ? done.filter((one) => one !== id) : [...done, id];
    setDone(next);
    try { localStorage.setItem(KEY, JSON.stringify({ ...kept(), [country]: next })); } catch { /* A telephone without room: it lasts until the page is closed. */ }
  };
  const all = done.length === steps.length;
  return (
    <>
      <div className="vp-scene">
        <Street lit={all ? LIGHTS : Math.round((done.length / steps.length) * LIGHTS)} label={words.drawn} />
        <p className="vp-count" role="status"><b>{words.counts[done.length]}</b> {all ? words.finished : words.lights}</p>
      </div>
      {children}
      {DAYS.map((when) => (
        <section key={when} className="vp-when" aria-labelledby={`vp-${when}`}>
          <h2 id={`vp-${when}`}>{words.when[when]}</h2>
          <ol>
            {steps.filter((step) => step.when === when).map((step) => (
              <li key={step.id} id={step.id} data-done={done.includes(step.id) || undefined}>
                <label className="vp-tick">
                  <input type="checkbox" checked={done.includes(step.id)} onChange={() => tick(step.id)} aria-label={`${words.done}: ${step.name}`} />
                  <svg viewBox="0 0 40 48" aria-hidden="true"><path className="vp-frame" d="M1 1h38v46H1z" /><path className="vp-glass" d="M5 5h30v38H5z" /><path className="vp-bars" d="M20 5v38M5 24h30" /></svg>
                </label>
                <div><h3>{step.name}</h3><StepBody step={step} words={words} /></div>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <p className="vp-small">{words.kept}</p>
    </>
  );
}
