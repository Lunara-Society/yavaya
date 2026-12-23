'use client';

import { useActionState, useState } from 'react';
import { createKeyAction, type KeyState } from './actions';

/** Something to copy, whole and selectable in case the browser does not let us. */
export function Copyable({ text, label, copy, copied }: { text: string; label: string; copy: string; copied: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="cn-copy">
      <label>
        {label}
        <input readOnly value={text} onFocus={(event) => event.currentTarget.select()} className="cn-field" />
      </label>
      <button
        type="button"
        className="btn btn-gold"
        onClick={() => {
          navigator.clipboard?.writeText(text).then(() => setDone(true), () => undefined);
        }}
      >
        <span aria-live="polite">{done ? copied : copy}</span>
      </button>
    </div>
  );
}

type Words = { name: string; hint: string; mine: string; studio?: string; create: string; once: string; copy: string; copied: string };

export function NewKey({ words, nameMax }: { words: Words; nameMax: number }) {
  const [state, action, busy] = useActionState<KeyState, FormData>(createKeyAction, {});
  return (
    <>
      {state.key ? (
        <div className="card" role="status">
          <Copyable key={state.key} text={state.key} label={words.once} copy={words.copy} copied={words.copied} />
        </div>
      ) : null}
      {state.error ? <p role="alert">{state.error}</p> : null}
      <form action={action} className="cn-form">
        <label>
          {words.name}
          <input name="name" required maxLength={nameMax} placeholder={words.hint} autoComplete="off" className="cn-field" />
        </label>
        <label className="cn-check">
          <input type="checkbox" name="mine" value="yes" /> {words.mine}
        </label>
        {words.studio ? (
          <label className="cn-check">
            <input type="checkbox" name="studio" value="yes" /> {words.studio}
          </label>
        ) : null}
        <div>
          <button type="submit" className="btn" disabled={busy}>
            {words.create}
          </button>
        </div>
      </form>
    </>
  );
}
