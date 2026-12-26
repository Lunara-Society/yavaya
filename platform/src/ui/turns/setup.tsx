'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { Dictate } from '@/ui/components/dictate';
import { PlacePicker, type PlacePickerLabels } from '@/ui/components/place-picker';
import { clockOf, type Week } from './times';

/**
 * How somebody works, on one sheet (docs/TURNS.md). They tell Roxi in one sentence and she fills it in; or they fill it in
 * themselves. What she understood is only written on the sheet: nothing is saved until they press the button.
 */
export type SetupService = { name: string; minutes: number; price: string };
export type SetupValues = { name: string; trade: string; locationId: string | null; corner: string; note: string; week: Week; services: SetupService[] };
export type SetupWords = Record<'tell' | 'tell_hint' | 'tell_go' | 'told' | 'told_none' | 'name' | 'name_hint' | 'trade' | 'place' | 'corner' | 'corner_hint' | 'corner_note' | 'note' | 'note_hint' | 'phone' | 'phone_note' | 'days' | 'from' | 'to' | 'break' | 'services' | 'service' | 'service_hint' | 'minutes' | 'price' | 'more' | 'less' | 'save' | 'private' | 'optional' | 'sending', string> & { day: readonly string[]; trades: ReadonlyArray<readonly [value: string, name: string]>; dictate: { start: string; stop: string; hint: string; failed: string } };
export type ToldAnswer = { heard: (Partial<Omit<SetupValues, 'services'>> & { services: SetupService[] }) | null; /** So that the same sentence said twice is heard twice. */ time: number } | null;
type Props = {
  words: SetupWords; lang: string; values: SetupValues; currency: string; needsPhone: boolean; placeLabels: PlacePickerLabels; lengths: ReadonlyArray<readonly [minutes: number, name: string]>; most: number;
  save: (before: { error: string } | null, form: FormData) => Promise<{ error: string } | null>; tell: (before: ToldAnswer, form: FormData) => Promise<ToldAnswer>;
  /** What they already told Roxi in the conversation. */ said?: string;
};
type Day = { open: boolean; from: string; to: string };
const USUAL: Day = { open: false, from: '08:00', to: '17:00' };
const NOON = ['12:00', '13:00'] as const;
/** From Monday, as a week is said. */
const ORDER = [1, 2, 3, 4, 5, 6, 0];

const daysOf = (week: Week): Day[] => week.map((spans) => (spans.length ? { open: true, from: clockOf(spans[0]![0]), to: clockOf(spans.at(-1)![1]) } : USUAL));
/** The hole in the middle, the same every day: what the sheet can say. */
function breakOf(week: Week): readonly [string, string] | null {
  const day = week.find((spans) => spans.length > 1);
  return day ? [clockOf(day[0]![1]), clockOf(day[1]![0])] : null;
}

export function Setup({ words, lang, values, currency, needsPhone, placeLabels, lengths, most, save, tell, said }: Props) {
  const [answer, saving, busy] = useActionState(save, null);
  const [told, telling, hearing] = useActionState(tell, null);
  const [name, setName] = useState(values.name);
  const [trade, setTrade] = useState(values.trade);
  const [days, setDays] = useState(() => daysOf(values.week));
  const [rest, setRest] = useState(() => breakOf(values.week));
  const [services, setServices] = useState<SetupService[]>(values.services.length ? values.services : [{ name: '', minutes: 30, price: '' }]);
  const telled = useRef<HTMLFormElement>(null);
  const wrong = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const heard = told?.heard;
    if (!heard) return;
    if (heard.name) setName(heard.name);
    if (heard.trade) setTrade(heard.trade);
    if (heard.week) { setDays(daysOf(heard.week)); setRest(breakOf(heard.week)); }
    if (heard.services.length) setServices(heard.services);
  }, [told]);
  // It came after the "#" of the address, from the conversation: here it is heard once.
  useEffect(() => {
    const given = said ?? new URLSearchParams(window.location.hash.slice(1)).get('dice');
    const box = telled.current?.elements.namedItem('said');
    if (!given || !(box instanceof HTMLTextAreaElement) || box.value) return;
    box.value = given.slice(0, 600);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    telled.current?.requestSubmit();
  }, [said]);
  useEffect(() => { if (answer?.error) wrong.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [answer]);
  const change = (at: number, more: Partial<SetupService>) => setServices((all) => all.map((one, i) => (i === at ? { ...one, ...more } : one)));
  return (
    <div className="tn-setup">
      <form ref={telled} action={telling} className="tn-tell">
        <label><span>{words.tell}</span><textarea name="said" rows={3} maxLength={600} placeholder={words.tell_hint} defaultValue="" /></label>
        <Dictate target="said" lang={lang} labels={words.dictate} />
        <button type="submit" disabled={hearing}>{hearing ? words.sending : words.tell_go}</button>
        {told ? <p className={`tn-say${told.heard ? '' : ' is-wrong'}`} role="status">{told.heard ? words.told : words.told_none}</p> : null}
      </form>
      <form action={saving} className="tn-sheet">
        <label><span>{words.name}</span><input name="name" required minLength={3} maxLength={60} placeholder={words.name_hint} autoComplete="organization" value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label><span>{words.trade}</span><select name="trade" value={trade} onChange={(event) => setTrade(event.target.value)}>{words.trades.map(([value, called]) => <option key={value} value={value}>{called}</option>)}</select></label>
        <fieldset className="tn-week"><legend>{words.days}</legend>
          {ORDER.map((day) => {
            const one = days[day]!;
            const set = (more: Partial<Day>) => setDays((all) => all.map((other, i) => (i === day ? { ...other, ...more } : other)));
            return (
              <div key={day} className={one.open ? '' : 'is-shut'}>
                <label><input type="checkbox" name={`open${day}`} checked={one.open} onChange={(event) => set({ open: event.target.checked })} /><span>{words.day[day]}</span></label>
                <input type="time" name={`from${day}`} aria-label={`${words.day[day]}, ${words.from}`} value={one.from} disabled={!one.open} onChange={(event) => set({ from: event.target.value })} />
                <input type="time" name={`to${day}`} aria-label={`${words.day[day]}, ${words.to}`} value={one.to} disabled={!one.open} onChange={(event) => set({ to: event.target.value })} />
              </div>
            );
          })}
          <div className={rest ? '' : 'is-shut'}>
            <label><input type="checkbox" name="rest" checked={rest !== null} onChange={(event) => setRest(event.target.checked ? NOON : null)} /><span>{words.break}</span></label>
            <input type="time" name="restFrom" aria-label={`${words.break}, ${words.from}`} value={rest?.[0] ?? NOON[0]} disabled={!rest} onChange={(event) => setRest((now) => [event.target.value, now?.[1] ?? NOON[1]])} />
            <input type="time" name="restTo" aria-label={`${words.break}, ${words.to}`} value={rest?.[1] ?? NOON[1]} disabled={!rest} onChange={(event) => setRest((now) => [now?.[0] ?? NOON[0], event.target.value])} />
          </div>
        </fieldset>
        <fieldset className="tn-offers"><legend>{words.services}</legend>
          {services.map((one, at) => (
            <div key={at}>
              <label className="is-wide"><span>{words.service}</span><input name="service" maxLength={40} placeholder={words.service_hint} autoComplete="off" value={one.name} onChange={(event) => change(at, { name: event.target.value })} /></label>
              <label><span>{words.minutes}</span><select name="minutes" value={one.minutes} onChange={(event) => change(at, { minutes: Number(event.target.value) })}>{[...lengths, ...(lengths.some(([minutes]) => minutes === one.minutes) ? [] : [[one.minutes, `${one.minutes} min`] as const])].sort((a, b) => a[0] - b[0]).map(([minutes, called]) => <option key={minutes} value={minutes}>{called}</option>)}</select></label>
              <label><span>{words.price} <em>{currency || words.optional}</em></span><input name="price" inputMode="decimal" maxLength={12} autoComplete="off" value={one.price} onChange={(event) => change(at, { price: event.target.value })} /></label>
              {services.length > 1 ? <button type="button" className="is-quiet" onClick={() => setServices((all) => all.filter((_, i) => i !== at))}>{words.less}</button> : null}
            </div>
          ))}
          {services.length < most ? <button type="button" onClick={() => setServices((all) => [...all, { name: '', minutes: 30, price: '' }])}>{words.more}</button> : null}
        </fieldset>
        <label><span>{words.place}</span><PlacePicker name="locationId" labels={placeLabels} initial={values.locationId} required /></label>
        <label><span>{words.corner} <em>{words.optional}</em></span><input name="corner" maxLength={120} placeholder={words.corner_hint} autoComplete="off" defaultValue={values.corner} /><small>{words.corner_note}</small></label>
        <label><span>{words.note} <em>{words.optional}</em></span><input name="note" maxLength={200} placeholder={words.note_hint} autoComplete="off" defaultValue={values.note} /></label>
        {needsPhone ? <label><span>{words.phone}</span><input name="phone" type="tel" required placeholder="+505 8888 8888" autoComplete="tel" /><small>{words.phone_note}</small></label> : null}
        {answer?.error ? <p ref={wrong} className="tn-say is-wrong" role="alert">{answer.error}</p> : null}
        <button type="submit" className="is-main" disabled={busy}>{busy ? words.sending : words.save}</button>
        <p className="tn-small">{words.private}</p>
      </form>
    </div>
  );
}
