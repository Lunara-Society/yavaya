'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { STUDY } from '@/config/study';
import { put } from '@/i18n/greeting';
import type { StudyWords } from '@/i18n/study';
import { hush, speak, whenVoices } from '@/ui/roxi/aloud';
import { answered, asNotes, dayOf, examDay, forToday, keepDecks, keptDecks, learned, nextIn, nextTurn, readNotes, withNotes, type Card, type Deck } from './cards';
import { linkFor, readShared, type Shared } from './link';

type Where = { at: 'home' } | { at: 'write'; deck?: Deck } | { at: 'ask'; id: string; line: number[]; /** They go through all of them once more: what they know does not wait longer for it. */ extra?: boolean } | { at: 'shared'; set: Shared };
const newId = (): string => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** "Repasa para tu examen" (docs/STUDY.md). */
export function Study({ words, locale, address }: { words: StudyWords; locale: string; /** Of the site, for the link that they send. */ address: string }) {
  const id = useId();
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [where, setWhere] = useState<Where>({ at: 'home' });
  const [today, setToday] = useState(0);
  const [open, setOpen] = useState(false);
  const [voice, setVoice] = useState(false);
  const [aloud, setAloud] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [exam, setExam] = useState('');
  const [notes, setNotes] = useState('');
  const top = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setToday(dayOf(new Date()));
    const mine = keptDecks();
    setDecks(mine);
    if (location.hash) void readShared(location.hash).then((set) => { if (set) setWhere({ at: 'shared', set }); });
    // Read once: a set of somebody else's does not stay in the address.
    if (location.hash) history.replaceState(null, '', location.pathname);
    // A page left open until the next day.
    const back = () => { if (!document.hidden) setToday(dayOf(new Date())); };
    document.addEventListener('visibilitychange', back);
    const stop = whenVoices(locale, setVoice);
    return () => { document.removeEventListener('visibilitychange', back); stop(); hush(); };
  }, [locale]);

  const change = (next: Deck[]) => { setDecks(next); setSaid(keepDecks(next) ? null : words.notKept); };
  const go = (next: Where) => { hush(); setOpen(false); setAsking(null); setWhere(next); requestAnimationFrame(() => { scrollTo({ top: 0 }); top.current?.focus({ preventScroll: true }); }); };
  const write = (deck?: Deck) => { setName(deck?.name ?? ''); setExam(deck?.exam ?? ''); setNotes(deck ? asNotes(deck.cards) : ''); setSaid(null); go({ at: 'write', ...(deck ? { deck } : {}) }); };
  const begin = (deck: Deck, all = false) => { const line = all ? deck.cards.map((_, i) => i) : forToday(deck.cards, today); if (line.length) go({ at: 'ask', id: deck.id, line, ...(all ? { extra: true } : {}) }); };

  const read = useMemo(() => readNotes(notes), [notes]);
  const save = () => {
    if (!decks || !read.cards.length || where.at !== 'write') return;
    const deck: Deck = { id: where.deck?.id ?? newId(), name: name.trim() || words.untitled, ...(examDay(exam) === undefined ? {} : { exam }), cards: withNotes(where.deck?.cards ?? [], read.cards, today) };
    change(where.deck ? decks.map((one) => (one.id === deck.id ? deck : one)) : [deck, ...decks]);
    if (where.deck) go({ at: 'home' }); else begin(deck);
  };
  const take = (set: Shared) => {
    if (!decks) return;
    const deck: Deck = { id: newId(), name: set.name || words.untitled, cards: set.cards.map((card): Card => ({ ...card, box: 0, due: today })) };
    change([deck, ...decks].slice(0, STUDY.sets));
    begin(deck);
  };
  const send = async (deck: Deck) => {
    const made = await linkFor(deck).catch(() => null);
    if (!made) { setSaid(words.tooLong); return; }
    setSaid(made.left ? put(words.leftOut, { n: made.left }) : null);
    window.open(`https://wa.me/?text=${encodeURIComponent(`${put(words.sendText, { name: deck.name })}\n${address}${made.link}`)}`, '_blank', 'noopener');
  };

  const deck = where.at === 'ask' ? decks?.find((one) => one.id === where.id) : undefined;
  const card = where.at === 'ask' ? deck?.cards[where.line[0] ?? -1] : undefined;
  useEffect(() => { if (aloud && card) speak([open ? card.a : card.q], locale, () => {}); }, [aloud, card, open, locale]);
  const answer = (knew: boolean) => {
    if (where.at !== 'ask' || !deck || !card || !decks) return;
    const at = where.line[0]!;
    // Going through them once more only tells what was not known.
    if (!where.extra || !knew) change(decks.map((one) => (one.id === deck.id ? { ...one, cards: one.cards.map((each, i) => (i === at ? answered(each, knew, today, examDay(one.exam)) : each)) } : one)));
    setOpen(false);
    setWhere({ ...where, line: nextTurn(where.line, knew) });
  };
  const many = (n: number) => (n === 1 ? words.countOne : put(words.count, { n }));

  const head = (title: string, lead?: string) => <header><h1 ref={top} tabIndex={-1}>{title}</h1>{lead ? <p>{lead}</p> : null}</header>;
  const small = <p className="st-small">{words.private}</p>;
  const told = said ? <p className="st-said" role="status">{said}</p> : null;

  if (where.at === 'shared') return (
    <div className="st">{head(words.shared, put(words.sharedLead, { n: many(where.set.cards.length) }))}
      <section className="st-set"><h2>{where.set.name || words.untitled}</h2><ul>{where.set.cards.slice(0, 5).map(({ q }) => <li key={q}>{q}</li>)}</ul></section>
      <p className="st-do"><button type="button" className="is-main" disabled={!decks || decks.length >= STUDY.sets} onClick={() => take(where.set)}>{words.keep}</button><button type="button" onClick={() => go({ at: 'home' })}>{words.cancel}</button></p>
      {decks && decks.length >= STUDY.sets ? <p className="st-said">{put(words.full, { n: STUDY.sets })}</p> : null}{small}
    </div>
  );

  if (where.at === 'write') return (
    <form className="st" onSubmit={(event) => { event.preventDefault(); save(); }}>{head(where.deck ? words.change : words.make)}
      <div className="st-field"><label htmlFor={`${id}name`}>{words.name}</label><input id={`${id}name`} type="text" maxLength={STUDY.name} placeholder={words.nameHint} value={name} onChange={(event) => setName(event.target.value)} autoComplete="off" /></div>
      <div className="st-field"><label htmlFor={`${id}notes`}>{words.notes}</label><small id={`${id}hint`}>{words.notesHint}</small><textarea id={`${id}notes`} aria-describedby={`${id}hint`} rows={9} placeholder={words.notesExample} value={notes} onChange={(event) => setNotes(event.target.value)} /></div>
      <div aria-live="polite" className="st-read">
        {read.cards.length ? <p><b>{many(read.cards.length)}</b></p> : null}
        {read.over ? <p>{put(words.over, { n: STUDY.cards })}</p> : null}
        {read.alone.length ? <><p>{words.alone}</p><ul>{read.alone.slice(0, 6).map((line) => <li key={line}>{line}</li>)}</ul></> : null}
      </div>
      <div className="st-field"><label htmlFor={`${id}exam`}>{words.exam}</label><input id={`${id}exam`} type="date" value={exam} onChange={(event) => setExam(event.target.value)} /></div>
      <p className="st-do"><button type="submit" className="is-main" disabled={!read.cards.length}>{where.deck ? words.save : words.begin}</button><button type="button" onClick={() => go({ at: 'home' })}>{words.cancel}</button></p>{small}
    </form>
  );

  if (where.at === 'ask' && deck) {
    if (!card) {
      const next = nextIn(deck.cards, today);
      return (
        <div className="st">{head(words.done, put(words.learned, { n: learned(deck.cards), all: deck.cards.length }))}{told}
          {next ? <p className="st-next">{put(next.days === 1 ? words.tomorrow : words.inDays, { n: next.many, days: next.days })}</p> : null}
          <p className="st-do"><button type="button" className="is-main" onClick={() => go({ at: 'home' })}>{words.back}</button><button type="button" onClick={() => begin(deck, true)}>{words.again}</button></p>
        </div>
      );
    }
    return (
      <div className="st st-ask">
        <p className="st-over"><span>{deck.name}</span><span>{put(words.left, { n: where.line.length })}</span></p>
        <section className="st-card" aria-live="polite"><h1 ref={top} tabIndex={-1}>{card.q}</h1>{open ? <p>{card.a}</p> : null}</section>
        <p className="st-do">{open ? <><button type="button" onClick={() => answer(false)}>{words.knewNot}</button><button type="button" className="is-main" onClick={() => answer(true)}>{words.knew}</button></> : <button type="button" className="is-main" onClick={() => setOpen(true)}>{words.show}</button>}</p>
        {told}
        <p className="st-less">{voice ? <button type="button" aria-pressed={aloud} onClick={() => { if (aloud) hush(); setAloud(!aloud); }}>{words.aloud}</button> : null}<button type="button" onClick={() => go({ at: 'home' })}>{words.leave}</button></p>
      </div>
    );
  }

  const examIn = (one: Deck) => { const day = examDay(one.exam); if (day === undefined || day < today) return null; return day === today ? words.examToday : day === today + 1 ? words.examTomorrow : put(words.examIn, { n: day - today }); };
  return (
    <div className="st">{head(words.h1, words.lead)}
      <p className="st-do"><button type="button" className="is-main" disabled={!decks || decks.length >= STUDY.sets} onClick={() => write()}>{words.make}</button></p>
      {decks && decks.length >= STUDY.sets ? <p className="st-said">{put(words.full, { n: STUDY.sets })}</p> : null}{told}
      {decks?.length ? (
        <section aria-labelledby={`${id}mine`}><h2 id={`${id}mine`}>{words.mine}</h2>
          <ul className="st-sets">{decks.map((one) => { const now = forToday(one.cards, today).length; return (
            <li key={one.id} className="st-set"><h3>{one.name}</h3>
              <p>{[now ? put(words.today, { n: now }) : words.noneToday, put(words.learned, { n: learned(one.cards), all: one.cards.length }), examIn(one)].filter(Boolean).join(' · ')}</p>
              {asking === one.id ? (
                <p className="st-do" role="alert"><span>{put(words.removeSure, { name: one.name })}</span><button type="button" onClick={() => { change(decks.filter((other) => other.id !== one.id)); setAsking(null); }}>{words.yesRemove}</button><button type="button" onClick={() => setAsking(null)}>{words.cancel}</button></p>
              ) : (
                <><p className="st-do"><button type="button" className="is-main" onClick={() => begin(one, now === 0)}>{now ? words.begin : words.again}</button></p>
                  <p className="st-less"><button type="button" onClick={() => void send(one)}>{words.send}</button><button type="button" onClick={() => write(one)}>{words.change}</button><button type="button" onClick={() => setAsking(one.id)}>{words.remove}</button></p></>
              )}
            </li>); })}</ul>
        </section>
      ) : null}
      {small}
    </div>
  );
}
