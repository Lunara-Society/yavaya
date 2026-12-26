'use client';

import { useEffect, useState } from 'react';
import { forgetSlip, keepSlip, keptSlips, type Slip } from './kept';
import { sayMinutes } from './say';

/** The slips of paper of this telephone, and the ones of their account (docs/TURNS.md). */
export type AccountSlip = Slip & { when: string };
const local = (at: number, lang: string): string => { const date = new Date(at); return `${date.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' })}, ${sayMinutes(date.getHours() * 60 + date.getMinutes())}`; };

export function MySlips({ words, account, lang }: { words: { title: string; see: string; kept: string }; account: readonly AccountSlip[]; lang: string }) {
  const [here, setHere] = useState<Slip[]>([]);
  useEffect(() => setHere(keptSlips()), []);
  const all = [...account, ...here.filter(({ code }) => !account.some((one) => one.code === code)).map((one) => ({ ...one, when: local(one.at, lang) }))].sort((a, b) => a.at - b.at);
  if (!all.length) return null;
  return (
    <section className="tn-mine" id="mios"><h2>{words.title}</h2>
      <ul>{all.map((one) => <li key={one.code}><a href={`/turno/t/${one.code}`}><b>{one.when}</b><span>{[one.service, one.shop].filter(Boolean).join(' · ')}</span><small>{words.see}</small></a></li>)}</ul>
      {here.length ? <p className="tn-small">{words.kept}</p> : null}
    </section>
  );
}

/** The slip that is open is kept, or taken out once it is of no use. And a new one is felt in the hand. */
export function KeepSlip({ slip, alive, fresh }: { slip: Slip; alive: boolean; fresh: boolean }) {
  useEffect(() => {
    if (alive) keepSlip(slip); else forgetSlip(slip.code);
    if (!fresh) return;
    navigator.vibrate?.([12, 60, 12, 60, 24]);
    // Reading it again is not taking another one.
    window.history.replaceState(null, '', window.location.pathname);
  }, [slip, alive, fresh]);
  return null;
}
/** Copies a link, and says that it did. */
export function CopyLink({ url, words }: { url: string; words: { copy: string; copied: string } }) {
  const [done, setDone] = useState(false);
  return <button type="button" onClick={() => { void navigator.clipboard?.writeText(url).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); }, () => undefined); }}>{done ? words.copied : words.copy}</button>;
}
export const PrintIt = ({ label }: { label: string }) => <button type="button" className="is-main" onClick={() => window.print()}>{label}</button>;
/** The page of whoever waits keeps itself up to date while it is looked at, unless they are writing or have something open: nothing of theirs is lost. */
export function Alive({ every }: { every: number }) {
  useEffect(() => {
    const timer = setInterval(() => {
      const busy = document.activeElement instanceof HTMLInputElement || document.querySelector('.tn details[open]') !== null;
      if (document.visibilityState === 'visible' && !busy) window.location.reload();
    }, every * 1000);
    return () => clearInterval(timer);
  }, [every]);
  return null;
}
