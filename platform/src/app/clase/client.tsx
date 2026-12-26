'use client';

import { useActionState } from 'react';
import { handInAction, type HandedState } from './actions';

type Words = Record<'key' | 'lessons' | 'hint' | 'send' | 'finish' | 'result' | 'finished', string>;

export function HandIn({ words }: { words: Words }) {
  const [state, act, busy] = useActionState<HandedState, FormData>(handInAction, {});
  if (state.finished) return <p role="status"><strong>{words.finished}</strong></p>;
  return (
    <form action={act} className="cl-form">
      {/* Not a password of anybody's: it is written here by the teacher, and no browser should offer to keep it. */}
      <label><span>{words.key}</span><input name="key" required autoComplete="off" spellCheck={false} autoCapitalize="none" maxLength={200} /></label>
      <label><span>{words.lessons}</span><textarea name="lessons" rows={14} spellCheck={false} aria-describedby="cl-hint" /></label>
      <p id="cl-hint" className="muted">{words.hint}</p>
      {state.error ? <p role="alert" className="mk-error">{state.error}</p> : null}
      <p className="cl-do">
        <button type="submit" name="do" value="send" className="btn btn-gold" disabled={busy}>{words.send}</button>
        <button type="submit" name="do" value="finish" className="btn btn-line" disabled={busy}>{words.finish}</button>
      </p>
      {state.result ? <section role="status"><h2>{words.result}</h2><pre tabIndex={0}>{state.result}</pre></section> : null}
    </form>
  );
}
