'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { leaveText, POSTER_PAGE } from '@/ui/poster/link';
import type { ChatWords } from './chat';

/** A text that she wrote with somebody (docs/roxi/SCHOOL.md): theirs to change, copy and send. What they change stays in this box, and goes when they leave. */
export default function Made({ text, words }: { text: string; words: ChatWords }) {
  const [now, setNow] = useState(text);
  const [copied, setCopied] = useState(false);
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  // As tall as what it says: a box with its own scroll inside a conversation is a trap for a thumb.
  useEffect(() => { const it = box.current; if (it) { it.style.height = 'auto'; it.style.height = `${it.scrollHeight + 2}px`; } }, [now]);
  const copy = () => {
    const done = () => setCopied(true);
    const byHand = () => { box.current?.select(); if (document.execCommand('copy')) done(); };
    if (navigator.clipboard) navigator.clipboard.writeText(now).then(done, byHand); else byHand();
  };
  return (
    <section className="wr-made">
      <label htmlFor={id}>{words.madeLabel}</label>
      <textarea id={id} ref={box} value={now} rows={2} onChange={(event) => { setNow(event.target.value); setCopied(false); }} />
      <p>
        <button type="button" className="rx-cta" onClick={copy}><span aria-live="polite">{copied ? words.copied : words.copy}</span></button>
        <a href={`https://wa.me/?text=${encodeURIComponent(now)}`} target="_blank" rel="noopener">{words.shareText}</a>
        <a href={POSTER_PAGE} onClick={() => leaveText(now)}>{words.makePicture}</a>
      </p>
    </section>
  );
}
