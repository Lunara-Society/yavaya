'use client';

import { useActionState, useState } from 'react';

/** What a business tells about itself, on /planes and on the list of the team (docs/PLANS-BUSINESS.md). What was typed stays when something is wrong. */
const FIELDS = ['name', 'what', 'town', 'person', 'phone'] as const;
export type FormWords = Record<(typeof FIELDS)[number] | 'name_hint' | 'what_hint' | 'town_hint' | 'send' | 'sending' | 'note', string>;
type Answer = { error: string } | null;
/** What they agree to before their card: with the conditions one touch away. `send` changes to what it does. */
export type AgreeWords = { text: string; show: string; read: string; href: string; go: string; where: string };
export function Agree({ words }: { words: AgreeWords }) {
  return (
    <>
      <label className="is-tick"><input type="checkbox" name="agree" value="yes" required /><span>{words.text}</span></label>
      <p className="pl-small"><a href={words.href} target="_blank" rel="noopener">{words.read}</a></p>
      <label className="is-tick"><input type="checkbox" name="show" value="yes" /><span>{words.show}</span></label>
    </>
  );
}
export function BusinessForm({ words, most, send, agree }: { agree?: AgreeWords; words: FormWords; most: { name: number; what: number; town: number }; send: (before: Answer, form: FormData) => Promise<Answer> }) {
  const [answer, sending, busy] = useActionState(send, null);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const own = (name: (typeof FIELDS)[number]) => ({ name, required: true, value: typed[name] ?? '', onChange: (event: { target: { value: string } }) => setTyped((all) => ({ ...all, [name]: event.target.value })) });
  return (
    <form action={sending} className="pl-form">
      <label><span>{words.name}</span><input {...own('name')} maxLength={most.name} placeholder={words.name_hint} autoComplete="organization" /></label>
      <label><span>{words.what}</span><input {...own('what')} maxLength={most.what} placeholder={words.what_hint} autoComplete="off" /></label>
      <label><span>{words.town}</span><input {...own('town')} maxLength={most.town} placeholder={words.town_hint} autoComplete="address-level2" /></label>
      <label><span>{words.person}</span><input {...own('person')} maxLength={most.name} autoComplete="name" /></label>
      <label><span>{words.phone}</span><input {...own('phone')} type="tel" inputMode="tel" maxLength={24} placeholder="8888 8888" autoComplete="tel-national" /></label>
      {agree ? <Agree words={agree} /> : null}
      {answer?.error ? <p className="pl-say is-wrong" role="alert">{answer.error}</p> : null}
      <button type="submit" className="is-main" disabled={busy}>{busy ? words.sending : agree ? agree.go : words.send}</button>
      <p className="pl-small">{agree ? `${agree.where} ${words.note}` : words.note}</p>
    </form>
  );
}
