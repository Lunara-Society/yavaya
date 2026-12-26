'use client';

import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { Dial } from './dial';
import { keepMe, keptMe } from './kept';
import { fill, sayMinutes } from './say';
import { startsIn, type Span } from './times';

/**
 * Choosing a turn: what, which day and at what time (docs/TURNS.md). It works out the hours on the telephone itself, so
 * nothing is waited for between one touch and the next; and without JavaScript it is still a form that sends.
 */
export type PickDay = { day: string; /** "Hoy", "Mañana", "lun 28", and how it is said in a sentence: "el lunes 28". */ short: string; date: string; long: string; /** Its midnight, in milliseconds. */ midnight: number; /** It does not open, or it has already closed. */ shut: boolean; open: readonly Span[]; free: readonly Span[] };
export type PickService = { id: string; name: string; minutes: number; /** Already written: "40 min" and "C$150". */ lasts: string; price: string };
export type PickWords = Record<'what' | 'day' | 'hour' | 'choose' | 'shut' | 'full' | 'morning' | 'afternoon' | 'night' | 'none' | 'none_any' | 'soonest' | 'turn' | 'dial' | 'who' | 'phone' | 'phone_note' | 'ask' | 'ask_hint' | 'optional' | 'chosen' | 'send' | 'move' | 'sending', string>;
export type Answer = { error: string } | null;
type Props = {
  slug: string; name: string; services: readonly PickService[]; days: readonly PickDay[]; step: { from: number; to: number }; words: PickWords; action: (before: Answer, form: FormData) => Promise<Answer>;
  /** They have a turn and are changing its hour. */ moving?: { code: string; minutes: number };
  me: { who: string; phone: string };
};
const MINUTE = 60_000;
const PARTS = [['morning', 0, 720], ['afternoon', 720, 1080], ['night', 1080, 1440]] as const;

export function Picker({ slug, name, services, days, step, words, action, moving, me }: Props) {
  const [answer, send, busy] = useActionState(action, null);
  const [serviceId, setService] = useState(services[0]?.id ?? '');
  const service = services.find(({ id }) => id === serviceId) ?? services[0];
  const minutes = moving?.minutes ?? service?.minutes ?? 30;
  /** Of each day, when it can begin. */
  const hours = useMemo(() => days.map(({ free }) => startsIn(free, minutes * MINUTE, { from: step.from * MINUTE, to: step.to * MINUTE })), [days, minutes, step.from, step.to]);
  const firstDay = hours.findIndex((all) => all.length > 0);
  const [dayAt, setDay] = useState(Math.max(firstDay, 0));
  const [chosen, setChosen] = useState<number | null>(null);
  const day = days[dayAt]!;
  const starts = hours[dayAt] ?? [];
  // Another service may not fit where the one before did.
  const at = chosen !== null && starts.includes(chosen) ? chosen : null;
  const [who, setWho] = useState(me.who);
  const [phone, setPhone] = useState(me.phone);
  const last = useRef<HTMLDivElement>(null);
  useEffect(() => { const kept = keptMe(); if (!kept) return; setWho((now) => now || kept.who); setPhone((now) => now || kept.phone); }, []);
  // Somebody took it while they were writing their name.
  useEffect(() => { if (answer?.error) last.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [answer]);

  const minuteOf = (one: number) => Math.round((one - day.midnight) / MINUTE);
  const spans = (all: readonly Span[]): Span[] => all.map(([from, to]) => [minuteOf(from), minuteOf(to)] as const);
  const choose = (one: number) => setChosen(one);
  if (firstDay < 0) return <p className="tn-say">{words.none_any}</p>;
  return (
    <form action={send} className="tn-pick" onSubmit={() => { if (!moving) keepMe({ who, phone }); }}>
      <input type="hidden" name="slug" value={slug} />{moving ? <input type="hidden" name="code" value={moving.code} /> : null}
      {moving ? null : (
        <fieldset className="tn-services"><legend>{words.what}</legend>
          {services.map((one) => (
            <label key={one.id}><input type="radio" name="service" value={one.id} checked={one.id === service?.id} onChange={() => setService(one.id)} /><span><b>{one.name}</b><small>{one.lasts}</small>{one.price ? <em>{one.price}</em> : null}</span></label>
          ))}
        </fieldset>
      )}
      <fieldset className="tn-days"><legend>{words.day}</legend>
        <div>{days.map((one, i) => (
          <label key={one.day}><input type="radio" name="day" value={one.day} checked={i === dayAt} disabled={!hours[i]?.length} onChange={() => { setDay(i); setChosen(null); }} /><span><b>{one.short}</b><small>{hours[i]?.length ? one.date : one.shut ? words.shut : words.full}</small></span></label>
        ))}</div>
      </fieldset>
      <fieldset className="tn-hours"><legend>{words.hour}</legend>
        <Dial name={name} label={words.dial} open={spans(day.open)} free={spans(day.free)} at={at === null ? null : minuteOf(at)} lasts={minutes} starts={starts.map(minuteOf)} onTurn={(one) => choose(day.midnight + one * MINUTE)} />
        <p className="tn-hint">{words.turn}</p>
        <div className="tn-list">
          {PARTS.map(([part, from, to]) => {
            const these = starts.filter((one) => minuteOf(one) >= from && minuteOf(one) < to);
            return these.length ? (
              <div key={part} role="group" aria-label={words[part]}><p>{words[part]}</p><div>{these.map((one) => (
                <label key={one}><input type="radio" name="at" required value={one} checked={one === at} onChange={() => choose(one)} /><span>{sayMinutes(minuteOf(one))}</span></label>
              ))}</div></div>
            ) : null;
          })}
          {starts.length ? null : <p>{words.none}</p>}
        </div>
      </fieldset>
      <div className="tn-end" ref={last}>
        {moving ? null : (
          <>
            <label><span>{words.who}</span><input name="who" required maxLength={40} autoComplete="name" value={who} onChange={(event) => setWho(event.target.value)} /></label>
            <label><span>{words.phone}</span><input name="phone" type="tel" required maxLength={24} autoComplete="tel" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /><small>{words.phone_note}</small></label>
            <label><span>{words.ask} <em>{words.optional}</em></span><input name="ask" maxLength={120} placeholder={words.ask_hint} autoComplete="off" /></label>
          </>
        )}
        <p className="tn-chosen" aria-live="polite">{at === null ? words.choose : fill(words.chosen, { service: service?.name ?? '', day: day.long, hour: sayMinutes(minuteOf(at)) })}</p>
        {answer?.error ? <p className="tn-say is-wrong" role="alert">{answer.error}</p> : null}
        <button type="submit" className="is-main" disabled={busy}>{busy ? words.sending : moving ? words.move : words.send}</button>
      </div>
    </form>
  );
}
