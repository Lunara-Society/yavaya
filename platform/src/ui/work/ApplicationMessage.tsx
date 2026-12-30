'use client';

import { useRef, useState } from 'react';

type Props = { min: number; max: number; label: string; hint: string; button: string; review: string; starter: string };

export function ApplicationMessage({ min, max, label, hint, button, review, starter }: Props) {
  const [text, setText] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  return (
    <div>
      <label>
        {label}
        <span className="hint">{hint}</span>
        <textarea ref={field} name="message" required minLength={min} maxLength={max}
          value={text} onChange={e => setText(e.target.value)} aria-describedby="application-help" />
      </label>
      <div className="btn-row">
        {!text && <button className="btn btn-line" type="button" onClick={() => {
          setText(starter + ' ');
          field.current?.focus();
        }}>{button}</button>}
        <span id="application-help" className="hint">{text && review} {text.length}/{max}</span>
      </div>
    </div>
  );
}
