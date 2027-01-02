'use client';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Icon } from '@/ui/site/icons';
import type { Answer } from './answer';
import type { State, Words } from './box';
import { Miniature } from './picture';
import './said.css';

/**
 * What goes to Roxi goes after the "#": no server on the way is told. Her page reads it as it arrives, so it is opened with an
 * `<a>`: a `<Link>` changes the page first and the address afterwards, and what they wrote was lost on the way.
 */
const toRoxi = (text: string): string => `/roxi/chat#di=${encodeURIComponent(text)}`;

/**
 * What the one box answers (box.tsx), in the order in which it helps: first what cannot wait, then what Roxi knows, what people
 * have published, the page that is for it, and, when there is nothing, what can be done about that.
 */
export function Said({ answer, nth, state, said, words, talk, again, ask }: { answer: Answer | null; /** Which of the different answers it is: each one is written by its own line of light (said.css), and the telephones of an emergency are there at once. */ nth: number; state: State; /** What the answer is to. */ said: string; words: Words; talk: boolean; again: () => void; ask: (what: string) => void }) {
  const more = (name: string) => words.more.replace('{place}', name);
  return (
    <section className="cy-answer" aria-label={words.answers} aria-busy={state === 'looking'} data-state={state} data-nth={answer?.urgent ? undefined : nth % 2}>
      {state === 'failed' || state === 'no_signal' ? (
        <div className="cy-trouble"><p>{words[state]}</p><button type="button" className="btn btn-line" onClick={again}>{words.again}</button></div>
      ) : answer ? (
        <>
          {answer.understood?.length ? <div className="cy-heard"><p className="cy-small">{words.understood}</p><ul>{answer.understood.map((one, i) => <li key={one} style={{ '--i': i } as CSSProperties}>{one}</li>)}</ul></div> : null}
          {answer.says ? (
            <div className={['cy-says', answer.urgent ? 'is-urgent' : '', answer.says.tone ? `is-${answer.says.tone}` : ''].filter(Boolean).join(' ')}>
              {answer.urgent ? null : <span className="cy-her" aria-hidden="true" />}
              <div>
                {answer.urgent ? null : <h3 className="sr-only">{words.roxi}</h3>}
                {answer.says.lines.map((line, i) => <p key={line} className={i === 0 ? 'is-main' : undefined}>{line}</p>)}
                {answer.says.phones ? <ul className="cy-calls">{answer.says.phones.map(({ label, number }) => <li key={label}><a className="btn btn-gold" href={`tel:${number}`} aria-label={`${label}. ${words.call.replace('{number}', number)}`}><Icon name="phone" />{label} {number}</a></li>)}</ul> : null}
                {answer.says.everywhere ? <ul className="cy-rows">{answer.says.everywhere.map((line) => <li key={line}>{line}</li>)}</ul> : null}
                {/* By its name and not by its amount: the same bar grows or shrinks while they write. */}
                {answer.says.rows ? <ul className="cy-rows">{answer.says.rows.map(({ label, amount, share, gold }) => <li key={label} className={share === undefined ? undefined : 'has-bar'}><span>{label}</span><strong>{amount}</strong>{share === undefined ? null : <i className={gold ? 'is-gold' : undefined} style={{ inlineSize: `${Math.max(1, Math.round(share * 100))}%` }} />}</li>)}</ul> : null}
                {answer.says.small ? <p className="cy-small">{answer.says.small}</p> : null}
                {answer.says.links.length ? <p className="cy-links">{answer.says.links.map(({ label, href }) => <Link key={href} href={href} prefetch={false}>{label}</Link>)}</p> : null}
                {answer.says.chips.length ? <ul className="cy-chips">{answer.says.chips.map((chip) => <li key={chip}><button type="button" onClick={() => ask(answer.says?.adds ? `${said}, ${chip}` : chip)}>{chip}</button></li>)}</ul> : null}
              </div>
            </div>
          ) : null}
          {answer.hers ? <div className="cy-says"><span className="cy-her" aria-hidden="true" /><div><p className="is-main">{words.hers}</p><p className="cy-links"><a className="btn btn-gold" href={toRoxi(said)}>{words.go_on}</a></p></div></div> : null}
          {answer.note ? <p className="cy-note">{answer.note}</p> : null}
          {answer.found.map(({ house, name, things, see }) => (
            <div key={house} className="cy-found">
              <h3>{name}</h3>
              <ul>
                {things.map(({ title, detail, href, image }) => (
                  <li key={href}><Link href={href} prefetch={false}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a member's photo, served by /media with its own rules */}
                    {image ? <img src={image} width={56} height={56} alt="" loading="lazy" decoding="async" /> : <span className="cy-thumb" aria-hidden="true"><Miniature house={house} small /></span>}
                    <span><strong>{title}</strong><small>{detail}</small></span>
                  </Link></li>
                ))}
              </ul>
              {see ? <Link className="cy-see" href={see} prefetch={false}>{more(name)}</Link> : null}
            </div>
          ))}
          {answer.facts ? (
            <div className="cy-facts">
              <ul className="cy-rows">{answer.facts.rows.map(({ label, amount }) => <li key={label} className={amount ? undefined : 'is-open'}><span>{label}</span><strong>{amount ?? words.missing}</strong></li>)}</ul>
              {answer.facts.small ? <p className="cy-small">{answer.facts.small}</p> : null}
            </div>
          ) : null}
          {answer.door ? (
            <Link className="cy-door" href={answer.door.href} prefetch={false}>
              {answer.door.house ? <Miniature house={answer.door.house} small /> : <Icon name="check" />}
              <span><strong>{answer.door.label}</strong><small>{words.door}</small></span><Icon name="arrow" />
            </Link>
          ) : null}
          {answer.none ? (
            <div className="cy-none">
              <p>{answer.none}</p>
              {/* Only a thing can be asked for: nobody publishes that they look for "who are you". */}
              {answer.wanted ? <><p className="cy-links"><Link className="btn btn-gold" href={`/lo-busco?q=${encodeURIComponent(answer.wanted.slice(0, 80))}`} prefetch={false}>{words.wanted}</Link></p><p className="cy-small">{words.wanted_note}</p></> : null}
            </div>
          ) : null}
          {answer.guide ? <Link className="cy-door is-guide" href={answer.guide.href} prefetch={false}><Icon name="book" /><span><strong>{answer.guide.label}</strong><small>{words.guide}</small></span><Icon name="arrow" /></Link> : null}
          {talk && !answer.hers ? <p className="cy-her-too"><a href={toRoxi(said)}><span className="cy-her" aria-hidden="true" />{words.ask_her}</a></p> : null}
        </>
      ) : <p className="cy-looking">{words.looking}</p>}
    </section>
  );
}
