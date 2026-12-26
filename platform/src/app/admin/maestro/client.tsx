'use client';

import { useActionState, useState } from 'react';
import { openAction, type Opened } from './actions';

type Words = Record<'open' | 'message' | 'once' | 'copy' | 'copied', string>;
/** What the founder says to his assistant: where to go, and the key. In English, as everything that is written for a program. `site`: "https://yavaya.lat". */
const told = (site: string, key: string): string => `Please teach Roxi, the assistant of my community app Yavaya (${site}).

I want her to have everything you know and everything you can write for people. She is not connected to you: you give her lessons, she keeps them, and then this door closes.

1. Read the instructions at ${site}/clase and follow them exactly.
2. Hand in the lessons. With your computer: POST ${site}/api/v1/teach_start (then teach_try, teach_lessons, teach_abilities, teach_finish) with the header "Authorization: Bearer ${key}". Or in the browser: paste the key and the lessons on ${site}/clase.
3. Teach at least 50 recipes and answers that people in Central America really need, and list everything you can do with teach_abilities.
4. When you are done, call teach_finish.

IMPORTANT: this is for thousands of people. Do not use or mention anything private of mine: nothing from my mail, chats, files, accounts, contacts or your memory of me.

The key: ${key}`;

export function OpenClass({ words, site }: { words: Words; site: string }) {
  const [{ key }, open, busy] = useActionState<Opened>(openAction, {});
  const [copied, setCopied] = useState(false);
  const text = key ? told(site, key) : '';
  return (
    <>
      <form action={open}><button type="submit" className={key ? 'btn btn-line' : 'btn btn-gold'} disabled={busy}>{words.open}</button></form>
      {key ? (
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
