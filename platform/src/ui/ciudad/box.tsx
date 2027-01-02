'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon } from '@/ui/site/icons';
import type { Answer } from './answer';

export type Words = Record<'label' | 'placeholder' | 'go' | 'clear' | 'answers' | 'looking' | 'understood' | 'missing' | 'more' | 'roxi' | 'guide' | 'hers' | 'go_on' | 'ask_her' | 'door' | 'wanted' | 'wanted_note' | 'no_signal' | 'failed' | 'again' | 'call', string>;

export type State = 'quiet' | 'looking' | 'here' | 'no_signal' | 'failed';

/** As long as somebody takes between two words. */
const PAUSE = 420;
const LETTERS = 3;
const LONGEST = 300;
const letters = (text: string): string => text.replace(/[^\p{L}\p{N}]/gu, '');

/** How what was found looks (said.tsx): asked for as soon as somebody touches the box, and not before. */
const showing = () => import('./said');
const Said = dynamic(() => showing().then((module) => module.Said), { ssr: false });

/** The places where something was found grow bright in the city, and only those. */
function light(houses: readonly string[]): void {
  document.querySelectorAll<HTMLElement>('#ciudad [data-house]').forEach((one) => one.classList.toggle('is-lit', houses.includes(one.dataset.house!)));
}

/**
 * The one box (docs/LOOK.md, "The box"). Whatever somebody writes is answered right under it, while they write: what people
 * have published in any district, what Roxi knows, or the page that is for it. Nobody has to know first where to look.
 *
 * What they write goes in the body of a request that is not kept anywhere. Without JavaScript it is a plain form, and /buscar
 * takes them where there is an answer.
 */
export function Box({ talk, words, children }: { /** Not in Google Play's app, where Roxi's pages do not exist. */ talk: boolean; words: Words; /** What is there while nothing is written. */ children: React.ReactNode }) {
  const [text, setText] = useState('');
  const [state, setState] = useState<State>('quiet');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [said, setSaid] = useState('');
  const box = useRef<HTMLInputElement>(null);
  const asking = useRef<AbortController | null>(null);
  const wait = useRef(0);

  const ask = useCallback(async (what: string) => {
    window.clearTimeout(wait.current);
    asking.current?.abort();
    const mine = new AbortController();
    asking.current = mine;
    setState('looking');
    try {
      const response = await fetch('/api/buscar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q: what, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }), signal: mine.signal });
      const sent = (await response.json()) as { ok: boolean; answer?: Answer };
      if (mine.signal.aborted) return;
      if (!sent.ok || !sent.answer) throw new Error(String(response.status));
      setAnswer(sent.answer); setSaid(what); setState('here');
      light([...sent.answer.found.map(({ house }) => house), ...(sent.answer.door?.house ? [sent.answer.door.house] : [])]);
    } catch {
      if (!mine.signal.aborted) setState(navigator.onLine ? 'failed' : 'no_signal');
    }
  }, []);
  const quiet = useCallback(() => { window.clearTimeout(wait.current); asking.current?.abort(); setState('quiet'); setAnswer(null); setSaid(''); light([]); }, []);

  const write = (next: string) => {
    setText(next);
    window.clearTimeout(wait.current);
    if (letters(next).length < LETTERS) { quiet(); return; }
    if (next.trim() !== said) wait.current = window.setTimeout(() => void ask(next.trim()), PAUSE);
  };
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!letters(text)) { box.current?.focus(); return; }
    if (text.trim() !== said || state !== 'here') void ask(text.trim());
    // The keyboard goes down, so that what is found can be seen.
    box.current?.blur();
  };
  useEffect(() => () => { window.clearTimeout(wait.current); asking.current?.abort(); }, []);

  // With the keyboard up there is half a screen left: the box goes up, and a strip of the city stays over it.
  const rise = () => window.setTimeout(() => {
    const top = box.current?.closest('.cy-sheet')?.getBoundingClientRect().top ?? 0;
    if (window.matchMedia('(max-width: 899px)').matches && top > 190) window.scrollBy({ top: top - 168, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, 180);

  return (
    <>
      <form className="cy-ask" id="buscar" action="/buscar" method="get" role="search" onSubmit={send}>
        <label className="sr-only" htmlFor="cy-q">{words.label}</label>
        <Icon name="search" />
        <input ref={box} id="cy-q" type="text" inputMode="search" name="q" value={text} maxLength={LONGEST} placeholder={words.placeholder} enterKeyHint="search" autoComplete="off" onChange={(event) => write(event.target.value)} onFocus={() => { void showing(); rise(); }} onKeyDown={(event) => { if (event.key === 'Escape' && text) { event.preventDefault(); setText(''); quiet(); } }} />
        {text ? <button type="button" className="cy-clear" onClick={() => { setText(''); quiet(); box.current?.focus(); }} aria-label={words.clear}><Icon name="close" /></button> : null}
        <button type="submit" className="cy-send" aria-label={words.go}><Icon name="arrow" /></button>
      </form>
      <p className="sr-only" role="status">{state === 'looking' ? words.looking : state === 'here' && answer?.none ? answer.none : ''}</p>
      {state === 'quiet' ? children : <Said answer={answer} state={state} said={said} words={words} talk={talk} again={() => void ask(text.trim())} ask={(what) => { setText(what); void ask(what); }} />}
    </>
  );
}
