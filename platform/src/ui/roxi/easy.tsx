'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { EasyWords } from '@/i18n/easy';
import { sayHour } from '@/server/domains/near/hour';
import { isPayCountry, type PayCountry } from '@/server/domains/roxi/guides/pay';
import { hush, speak, whenVoices } from './aloud';
import { cleanName, cleanPhone, EASY_HASH, EASY_PEOPLE, faceOf, hrefOf, keepEasy, keptEasy, packEasy, unpackEasy, whatsappOf, type Easy, type EasyPerson } from './easy-store';
import { Install } from './install';

type Country = { code: PayCountry; name: string; ambulance: string; police: string; fire: string };
type Member = { name: string; country?: string; people: number };
type View = 'wait' | 'setup' | 'received' | 'screen' | 'help';
const [NOON, EVENING] = [12, 19];
const TICK_MS = 15_000;
/** What is said of itself after pressing "Estoy bien", before the button is a button again. */
const SAID_MS = 60_000;
const fill = (text: string, values: Record<string, string>): string => Object.entries(values).reduce((all, [key, value]) => all.replace(`{${key}}`, value), text);

/** Drawn with a thick line, to be known from far away. */
const DRAWN = {
  phone: 'M15 7h7l4 10-5 4c2.500 5 6 8.500 11 11l4-5 10 4v7c0 3-2.500 5-5 5C23 42 6 25 6 12c0-3 2-5 9-5z', chat: 'M8 9h32v24H22l-9 8v-8H8zM16 18h16M16 25h10', well: 'M9 25l10 10L39 13', help: 'M24 6 44 41H4zM24 18v11M24 35v.500', today: 'M8 11h32v30H8zM8 20h32M16 6v9M32 6v9M16 28h6M27 28h6M16 34h6',
  hear: 'M8 18v12h8l11 9V9L16 18zM33 17c4 4 4 10 0 14M38 12c7 7 7 17 0 24', ambulance: 'M24 9v30M9 24h30', police: 'M24 5 41 11v12c0 10-7 17-17 20C14 40 7 33 7 23V11z', fire: 'M24 5c2 8 13 12 13 23a13 13 0 0 1-26 0c0-6 4-8 5-13 3 2 4 4 4 7 4-4 5-10 4-17z',
} as const;
const Icon = ({ of }: { of: keyof typeof DRAWN }) => <svg className="fz-icon" viewBox="0 0 48 48" aria-hidden="true"><path d={DRAWN[of]} /></svg>;
/** `at`: their place on the list gives them a colour, the same on every screen: it is how somebody who does not read knows who it is. */
const Face = ({ person, at }: { person: EasyPerson; at: number }) => (person.photo ? <img className="fz-face" src={person.photo} alt="" /> : <span className={`fz-face is-${at + 1}`} aria-hidden="true">{person.name[0]!.toLocaleUpperCase('es')}</span>);
const Big = ({ children, hint }: { children: ReactNode; hint?: string }) => <span className="fz-said"><b>{children}</b>{hint ? <small>{hint}</small> : null}</span>;

export function EasyScreen({ words, locale, address, countries, member, well }: { words: EasyWords; locale: string; address: string; countries: readonly Country[]; member?: Member; well: () => Promise<number | null> }) {
  const [view, setView] = useState<View>('wait');
  const [easy, setEasy] = useState<Easy>({ name: '', people: [] });
  const [now, setNow] = useState<Date | null>(null);
  const [voices, setVoices] = useState(false);
  const [talking, setTalking] = useState(false);
  const [told, setTold] = useState<'asking' | 'yes' | 'no' | null>(null);

  useEffect(() => {
    // Somebody prepared it on another telephone: it is looked at before it is kept, and the address forgets it at once.
    const sent = unpackEasy(new URLSearchParams(window.location.hash.slice(1)).get(EASY_HASH) ?? '');
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
    const mine = keptEasy();
    if (sent) { setEasy(sent); setView('received'); }
    else if (mine?.people.length) { setEasy(mine); setView('screen'); }
    else { setEasy({ name: member?.name ?? '', ...(isPayCountry(member?.country) ? { country: member.country } : {}), people: [] }); setView('setup'); }
    setNow(new Date());
    const clock = setInterval(() => setNow(new Date()), TICK_MS);
    return () => { clearInterval(clock); hush(); };
  }, [member?.name, member?.country]);
  useEffect(() => whenVoices(locale, setVoices), [locale]);
  useEffect(() => { window.scrollTo(0, 0); }, [view]);

  const open = (next: View) => { hush(); setTalking(false); setView(next); };
  const tag = locale === 'es' ? 'es' : 'en';
  const day = now ? new Intl.DateTimeFormat(tag, { weekday: 'long', day: 'numeric', month: 'long' }).format(now) : '';
  const hour = now ? sayHour(now, Intl.DateTimeFormat().resolvedOptions().timeZone, tag) : '';
  const hello = !now ? '' : now.getHours() < NOON ? words.morning : now.getHours() < EVENING ? words.afternoon : words.night;
  const called = (person: EasyPerson) => fill(person.via === 'whatsapp' && whatsappOf(person.phone, easy.country) ? words.write : words.call, { name: person.name });
  const country = countries.find(({ code }) => code === easy.country) ?? countries[0]!;
  const [first] = easy.people;
  const nearFirst = first ? whatsappOf(first.phone, easy.country) : null;

  const listen = () => {
    if (talking) { hush(); setTalking(false); return; }
    setTalking(true);
    const here = view === 'help' ? [words.help, `${words.ambulance}: ${[...country.ambulance].join(' ')}`, `${words.police}: ${[...country.police].join(' ')}`, `${words.fire}: ${[...country.fire].join(' ')}`, words.notUs] : [`${hello}${easy.name ? `, ${easy.name}` : ''}.`, fill(words.spoken, { day, hour }), ...easy.people.map(called), words.roxi, words.well, ...(member ? [words.today] : []), words.help];
    speak(here, locale, () => setTalking(false));
  };
  const sayWell = async () => {
    setTold('asking');
    const many = await well().catch(() => null);
    setTold(many ? 'yes' : 'no');
    setTimeout(() => setTold(null), SAID_MS);
  };

  if (view === 'wait') return null;
  if (view === 'received') {
    return (
      <section className="fz-setup">
        <h1>{words.received}</h1>
        <p>{words.receivedCheck}</p>
        <ul className="fz-known">{easy.people.map((person) => <li key={person.phone}><b>{person.name}</b> <span>{person.phone}</span></li>)}</ul>
        <p className="fz-do"><button type="button" className="is-main" onClick={() => { keepEasy(easy); open('screen'); }}>{words.keep}</button><button type="button" onClick={() => { const mine = keptEasy(); if (mine) setEasy(mine); else setEasy({ name: '', people: [] }); open(mine?.people.length ? 'screen' : 'setup'); }}>{words.no}</button></p>
      </section>
    );
  }
  if (view === 'setup') return <Setup words={words} easy={easy} countries={countries} address={address} save={(next) => { if (!keepEasy(next)) return false; setEasy(next); open('screen'); return true; }} />;

  const ear = voices ? <button type="button" className="fz-ear" aria-pressed={talking} onClick={listen}><Icon of="hear" />{talking ? words.quiet : words.listen}</button> : null;
  if (view === 'help') {
    return (
      <section className="fz-screen is-help">
        <header><h1>{words.help}</h1>{ear}</header>
        {([['ambulance', country.ambulance], ['police', country.police], ['fire', country.fire]] as const).map(([what, number]) => <a key={what} className="fz-tile is-red" href={`tel:${number}`}><Icon of={what} /><Big>{words[what]} {number}</Big></a>)}
        {easy.people.map((person, i) => <a key={person.phone} className="fz-tile" href={`tel:${person.phone}`}><Face person={person} at={i} /><Big>{fill(words.call, { name: person.name })}</Big></a>)}
        <p className="fz-note">{words.notUs}</p>
        <button type="button" className="fz-back" onClick={() => open('screen')}>{words.back}</button>
      </section>
    );
  }
  return (
    <section className="fz-screen">
      <header>
        <h1>{hello}{easy.name ? `, ${easy.name}` : ''}</h1>
        <p className="fz-day"><span>{day}</span> <b>{hour}</b></p>
        {ear}
      </header>
      {easy.people.map((person, i) => <a key={person.phone} className="fz-tile" href={hrefOf(person, easy.country)}><Face person={person} at={i} /><Big>{called(person)}</Big></a>)}
      <a className="fz-tile is-roxi" href="/roxi/chat#manos"><img className="fz-face" src="/roxi/icon-192.png" alt="" /><Big hint={words.roxiHint}>{words.roxi}</Big></a>
      {member?.people ? (
        <button type="button" className="fz-tile is-well" disabled={told === 'asking'} onClick={() => { void sayWell(); }}><Icon of="well" /><Big hint={told === 'yes' ? undefined : words.wellHint}>{told === 'yes' ? words.wellSaid : told === 'no' ? words.wellFailed : words.well}</Big></button>
      ) : nearFirst ? (
        <a className="fz-tile is-well" href={`https://wa.me/${nearFirst}?text=${encodeURIComponent(words.wellText)}`}><Icon of="well" /><Big hint={fill(words.write, { name: first!.name })}>{words.well}</Big></a>
      ) : null}
      {member ? <a className="fz-tile is-today" href={`/roxi/chat#di=${encodeURIComponent(words.todayAsk)}`}><Icon of="today" /><Big hint={words.todayHint}>{words.today}</Big></a> : null}
      <button type="button" className="fz-tile is-red" onClick={() => open('help')}><Icon of="help" /><Big hint={words.helpHint}>{words.help}</Big></button>
      <footer><span className="fz-install"><Install words={words} /></span><button type="button" onClick={() => open('setup')}>{words.change}</button><a href="/">{words.leave}</a></footer>
    </section>
  );
}

const BLANK: EasyPerson = { name: '', phone: '', via: 'call' };
/** Filled in once, by whoever helps. Nothing in it is sent to Yavaya: there is no form that goes anywhere. */
function Setup({ words, easy, countries, address, save }: { words: EasyWords; easy: Easy; countries: readonly Country[]; address: string; save: (easy: Easy) => boolean }) {
  const [name, setName] = useState(easy.name);
  const [country, setCountry] = useState<PayCountry | undefined>(easy.country);
  const [people, setPeople] = useState<EasyPerson[]>(easy.people.length ? easy.people : [BLANK]);
  const [wrong, setWrong] = useState<'needPerson' | 'noRoom' | null>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const change = (at: number, part: Partial<EasyPerson>) => { setWrong(null); setPeople((all) => all.map((one, i) => (i === at ? { ...one, ...part } : one))); };
  const tidy = useCallback((): Easy | null => {
    const ready = people.map((one) => ({ ...one, name: cleanName(one.name), phone: cleanPhone(one.phone) })).filter((one) => one.name && one.phone);
    return ready.length ? { name: cleanName(name), ...(country ? { country } : {}), people: ready } : null;
  }, [people, name, country]);
  const fail = (what: 'needPerson' | 'noRoom') => { setWrong(what); requestAnimationFrame(() => alert.current?.focus()); };
  const send = () => {
    const ready = tidy();
    if (!ready) { fail('needPerson'); return; }
    setWrong(null);
    window.open(`https://wa.me/?text=${encodeURIComponent(`${words.sendText} ${address}#${EASY_HASH}=${packEasy(ready)}`)}`, '_blank', 'noopener');
  };
  return (
    <section className="fz-setup">
      <h1>{words.title}</h1>
      <p>{words.lead}</p>
      <label className="fz-field"><b>{words.who}</b><input value={name} onChange={(event) => setName(event.target.value)} autoComplete="off" maxLength={30} /><small>{words.whoHint}</small></label>
      <fieldset><legend>{words.country}</legend><p className="fz-choose">{countries.map((one) => <button key={one.code} type="button" aria-pressed={country === one.code} onClick={() => setCountry(one.code)}>{one.name}</button>)}</p></fieldset>
      <fieldset>
        <legend>{words.people}</legend>
        <small>{words.peopleHint}</small>
        {people.map((person, i) => (
          <div key={i} className="fz-person">
            <label className="fz-photo">{person.photo ? <img className="fz-face" src={person.photo} alt="" /> : <span className="fz-face" aria-hidden="true">+</span>}<span>{person.photo ? words.photoChange : words.photo}</span><input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) void faceOf(file).then((photo) => { if (photo) change(i, { photo }); }); }} /></label>
            <label className="fz-field"><b>{words.name}</b><input value={person.name} onChange={(event) => change(i, { name: event.target.value })} autoComplete="off" maxLength={30} /></label>
            <label className="fz-field"><b>{words.phone}</b><input value={person.phone} onChange={(event) => change(i, { phone: event.target.value })} type="tel" inputMode="tel" autoComplete="off" maxLength={24} /></label>
            <p className="fz-choose" role="group" aria-label={words.via}><span>{words.via}</span><button type="button" aria-pressed={person.via === 'call'} onClick={() => change(i, { via: 'call' })}>{words.viaCall}</button><button type="button" aria-pressed={person.via === 'whatsapp'} onClick={() => change(i, { via: 'whatsapp' })}>{words.viaWhatsapp}</button></p>
            {people.length > 1 ? <button type="button" className="is-quiet" onClick={() => setPeople((all) => all.filter((_, at) => at !== i))}>{words.remove}</button> : null}
          </div>
        ))}
        {people.length < EASY_PEOPLE ? <button type="button" onClick={() => setPeople((all) => [...all, BLANK])}>{words.add}</button> : null}
      </fieldset>
      {wrong ? <p ref={alert} className="fz-wrong" role="alert" tabIndex={-1}>{words[wrong]}</p> : null}
      <p className="fz-do"><button type="button" className="is-main" onClick={() => { const ready = tidy(); if (!ready) fail('needPerson'); else if (!save(ready)) fail('noRoom'); }}>{words.see}</button><button type="button" onClick={send}>{words.send}</button></p>
      <small>{words.sendHint}</small>
      <p className="fz-out"><a href="/">{words.leave}</a></p>
    </section>
  );
}
