'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useListening } from '@/ui/roxi/listening';
import type { Place } from './places';
import type { Say } from './tell';

/** Where from, or where to: written, or said, with what the map knows under it as they write. */
export function Field({ say, locale, label, hint, text, onText, onPick, options, recent, note, children }: {
  say: Say; locale: string; label: string; hint: string; text: string; onText: (text: string) => void; onPick: (place: Place) => void;
  /** Null while it is not known yet. */ options: Place[] | null; recent: Place[]; note: string | null; children?: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { can, hearing, trouble, start, finish } = useListening({ locale, country: 'ni', onHeard: (said) => { onText(said); setOpen(true); input.current?.focus(); } });
  const list = text.trim() ? options ?? [] : recent;
  const shown = open && list.length > 0;
  useEffect(() => { setAt(-1); }, [text]);
  const pick = (place: Place) => { setOpen(false); onPick(place); };
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape') { setOpen(false); return; }
    // The search key of the telephone: the form goes on with what is written, and the list is no longer in the way.
    if (event.key === 'Enter' && at < 0) { setOpen(false); return; }
    if (!list.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setOpen(true); setAt((now) => (now + (event.key === 'ArrowDown' ? 1 : list.length + (now < 0 ? 0 : -1))) % list.length); }
    if (event.key === 'Enter' && shown && at >= 0) { event.preventDefault(); pick(list[at]!); }
  };
  return (
    <div className="bus-field" ref={box} onBlur={(event) => { if (!box.current?.contains(event.relatedTarget)) setOpen(false); }}>
      <label htmlFor={id}>{label}</label>
      <div className="bus-write">
        <input ref={input} id={id} value={hearing !== null ? hearing || say('listening') : text} readOnly={hearing !== null} placeholder={hint} autoComplete="off" enterKeyHint="search" maxLength={160}
          role="combobox" aria-expanded={shown} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={shown && at >= 0 ? `${id}-${at}` : undefined} aria-describedby={note ? `${id}-note` : undefined}
          onChange={(event) => { onText(event.target.value); setOpen(true); }} onFocus={(event) => { setOpen(true); event.target.select(); }} onKeyDown={keys} />
        {can ? <button type="button" className={`bus-mic${hearing !== null ? ' is-on' : ''}`} aria-pressed={hearing !== null} aria-label={say('talk')} onClick={hearing !== null ? finish : start}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg></button> : null}
      </div>
      <ul id={`${id}-list`} role="listbox" aria-label={text.trim() ? label : say('recent')} hidden={!shown}>
        {list.map((place, i) => (
          // The finger, not the field, keeps the page from closing the list before it is chosen.
          <li key={`${place.name}${place.at.join()}`} id={`${id}-${i}`} role="option" aria-selected={i === at} onPointerDown={(event) => event.preventDefault()} onClick={() => pick(place)}>
            <b>{place.name}</b><span>{[say(`kind.${place.kind as 'b'}`), place.near ? say('near', { barrio: place.near }) : ''].filter(Boolean).join(', ')}</span>
          </li>
        ))}
      </ul>
      {children}
      {note || trouble ? <p id={`${id}-note`} className="bus-note" role="status">{note ?? say(trouble === 'blocked' ? 'blocked' : 'unheard')}</p> : null}
    </div>
  );
}
