'use client';

import type { FormEvent } from 'react';
import { whereTo } from './ask';

/**
 * The one box of the home page. Where it leads is decided on the telephone itself (ask.ts), so that what somebody writes to Roxi
 * reaches her page and no list of addresses on the way. Without JavaScript the same form goes to /buscar, which decides the same.
 */
export function AskBox({ talk, label, placeholder, go }: { talk: boolean; label: string; placeholder: string; go: string }) {
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const box = event.currentTarget.elements.namedItem('q') as HTMLInputElement;
    if (box.value.trim()) window.location.assign(whereTo(box.value, { talk }));
    else box.focus();
  };
  return (
    <form className="pz-ask" id="buscar" action="/buscar" method="get" role="search" onSubmit={send}>
      <label className="sr-only" htmlFor="pz-q">{label}</label>
      <input id="pz-q" type="search" name="q" maxLength={300} placeholder={placeholder} enterKeyHint="search" autoComplete="off" />
      <button type="submit" className="btn btn-gold">{go}</button>
    </form>
  );
}
