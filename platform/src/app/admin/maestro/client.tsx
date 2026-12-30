'use client';

import { useActionState, useState } from 'react';
import { openAction, pasteAction, type Opened, type Pasted } from './actions';

type Words = Record<'open' | 'message' | 'once' | 'copy' | 'copied', string>;
export function OpenClass({ words }: { words: Words }) {
  const [{ text }, open, busy] = useActionState<Opened>(openAction, {});
  const [copied, setCopied] = useState(false);
  return (
    <>
      <form action={open}><button type="submit" className={text ? 'btn btn-line' : 'btn btn-gold'} disabled={busy}>{words.open}</button></form>
      {text ? (
        <div className="sc-message" role="status">
          <label>
            <strong>{words.message}</strong>
            <textarea readOnly value={text} rows={12} onFocus={(event) => event.currentTarget.select()} />
          </label>
          <p className="muted">{words.once}</p>
          <button type="button" className="btn btn-gold" onClick={() => { navigator.clipboard?.writeText(text).then(() => setCopied(true), () => undefined); }}><span aria-live="polite">{copied ? words.copied : words.copy}</span></button>
        </div>
      ) : null}
    </>
  );
}

type PasteWords = Record<'label' | 'hint' | 'do' | 'busy' | 'fix' | 'copy' | 'copied', string>;
/** For an assistant that cannot reach the website: he copies what it wrote and leaves it here whole. */
export function PasteLessons({ words }: { words: PasteWords }) {
  const [state, act, busy] = useActionState<Pasted, FormData>(pasteAction, {});
  const [copied, setCopied] = useState(false);
  return (
    <form action={act} className="sc-paste">
      <label><strong>{words.label}</strong><textarea name="text" rows={6} required spellCheck={false} autoCapitalize="none" aria-describedby="sc-paste-hint" /></label>
      <p id="sc-paste-hint" className="muted">{words.hint}</p>
      <button type="submit" className="btn btn-gold" disabled={busy}>{busy ? words.busy : words.do}</button>
      {state.said ? <p className="mk-banner" role="status">{state.said}</p> : null}
      {state.error ? <p className="mk-error" role="alert">{state.error}</p> : null}
      {state.fix ? (
        <div className="sc-message">
          <label><strong>{words.fix}</strong><textarea readOnly rows={8} value={state.fix} onFocus={(event) => event.currentTarget.select()} /></label>
          <button type="button" className="btn btn-line" onClick={() => { navigator.clipboard?.writeText(state.fix!).then(() => setCopied(true), () => undefined); }}><span aria-live="polite">{copied ? words.copied : words.copy}</span></button>
        </div>
      ) : null}
    </form>
  );
}
