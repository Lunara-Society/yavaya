'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GREETING, newYear, OCCASIONS, type Occasion } from '@/config/greeting';
import { put, type GreetingWords } from '@/i18n/greeting';
import { cleanPerson, linkFor, readLink, typed, type Sent } from './link';
import { Screen, type Shown } from './screen';

const OWN = -1;
const PHOTO = 900;
/** "María José" for the name of a file. Matches " " and "'"; rejects "a" and "7". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5Ea-z0-9%5D%2B */
const NOT_IN_A_FILE = /[^a-z0-9]+/g;
/** The accents, once they are apart from their letters. Matches the one of "í"; rejects "i". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5Cp%7BM%7D */
const ACCENTS = /\p{M}/gu;

/** Their photo, no larger than it will be seen. */
async function photoFrom(file: Blob): Promise<HTMLCanvasElement | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  const k = Math.min(1, PHOTO / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * k); canvas.height = Math.round(image.height * k);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

/** "Roxi te felicita" (docs/roxi/GREETING.md): whoever comes to make one, and whoever opens the one that they were sent. */
export function Greeting({ words, site }: { words: Omit<GreetingWords, 'chat'>; site: string }) {
  const { page, trouble, open } = words;
  const [sent, setSent] = useState<Sent | null>(null);
  const [awake, setAwake] = useState(false);
  const [year, setYear] = useState<number | null>(null);
  const [occasion, setOccasion] = useState<Occasion>('birthday');
  const [name, setName] = useState('');
  const [message, setMessage] = useState(0);
  const [own, setOwn] = useState('');
  const [from, setFrom] = useState('');
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const [voice, setVoice] = useState<AudioBuffer | null>(null);
  const [recording, setRecording] = useState<number | null>(null);
  const [making, setMaking] = useState<number | null>(null);
  const [made, setMade] = useState<{ file: File; url: string } | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stopper = useRef<AbortController | null>(null);
  const nameBox = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const now = newYear(new Date());
    const read = () => {
      const found = readLink(location.hash);
      // A greeting of the year that has passed is still opened, with the year that it is now.
      setYear(now ?? (found?.occasion === 'newyear' ? new Date().getFullYear() : null));
      setSent(found?.open ? found : null);
      if (found && !found.open) { setOccasion(found.occasion); setName(found.name); } else if (!found && now) setOccasion('newyear');
      setAwake(true);
    };
    read();
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, []);
  useEffect(() => () => { stopper.current?.abort(); if (recorder.current?.state === 'recording') recorder.current.stop(); }, []);
  useEffect(() => { if (!made) return; result.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); return () => URL.revokeObjectURL(made.url); }, [made]);

  const now = words.occasions[occasion];
  const shown = useMemo<Shown>(() => {
    const kind = sent?.occasion ?? occasion;
    const those = words.occasions[kind];
    const who = sent ? sent.name : cleanPerson(name, GREETING.name) || those.example;
    const by = sent ? sent.from : cleanPerson(from, GREETING.from);
    return {
      occasion: kind, name: who, rows: those.rows.map(({ text, size }) => ({ text: put(text, { year: year ?? new Date().getFullYear() }), size })),
      message: sent ? those.messages[sent.message]! : message === OWN ? own.trim() : those.messages[message]!, from: by ? put(words.from, { name: by }) : '', made: words.made, photo: sent ? null : photo, voice: sent ? null : voice,
    };
  }, [sent, occasion, name, from, message, own, photo, voice, year, words]);
  // What was made is no longer what is seen.
  const change = <T,>(set: (value: T) => void) => (value: T) => { set(value); setMade(null); setSaid(null); };

  const record = async () => {
    setSaid(null);
    const ear = await navigator.mediaDevices?.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch(() => null);
    if (!ear) return setSaid(trouble.microphone);
    const machine = new MediaRecorder(ear);
    const parts: Blob[] = [];
    const began = performance.now();
    setRecording(0);
    const clock = setInterval(() => { const seconds = (performance.now() - began) / 1000; setRecording(seconds); if (seconds > GREETING.voice && machine.state === 'recording') machine.stop(); }, 200);
    machine.ondataavailable = ({ data }) => parts.push(data);
    machine.onstop = async () => {
      clearInterval(clock);
      ear.getTracks().forEach((track) => track.stop());
      setRecording(null);
      const { trimmed, RATE } = await import('@/ui/estudio3d/music');
      const heard = await new Blob(parts, { type: machine.mimeType }).arrayBuffer().then((data) => new OfflineAudioContext(1, RATE, RATE).decodeAudioData(data)).catch(() => null);
      const clean = heard && trimmed(heard, GREETING.voice);
      if (!clean) return setSaid(trouble.silence);
      setVoice(clean); setMade(null);
    };
    recorder.current = machine;
    machine.start();
  };

  const named = (): boolean => {
    if (cleanPerson(name, GREETING.name)) return true;
    setSaid(trouble.name); nameBox.current?.focus();
    return false;
  };
  const make = async () => {
    if (!named()) return;
    setSaid(null); setMade(null); setMaking(0);
    stopper.current = new AbortController();
    const { signal } = stopper.current;
    result.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
    // A telephone that sleeps in the middle leaves the video half written.
    const awakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
    try {
      const { film } = await import('./film');
      const { file } = await film(shown, signal, (done, all) => setMaking(Math.floor((done / all) * 100)));
      const to = shown.name.normalize('NFD').replace(ACCENTS, '').toLowerCase().replace(NOT_IN_A_FILE, '-');
      const whole = new File([file], `${[now.file, to].filter(Boolean).join('-')}.mp4`, { type: 'video/mp4' });
      setMade({ file: whole, url: URL.createObjectURL(whole) });
    } catch (error) {
      if (!signal.aborted) setSaid((error as Error)?.name === 'CannotFilm' ? trouble.cannot : trouble.failed);
    } finally {
      setMaking(null);
      void awakeLock?.release();
    }
  };
  const wish = (): string => put(words.sent[occasion], { name: cleanPerson(name, GREETING.name) });
  const save = () => { if (!made) return; const link = document.createElement('a'); link.href = made.url; link.download = made.file.name; link.click(); };
  const send = async () => {
    if (!made) return;
    if (!navigator.canShare?.({ files: [made.file] })) return save();
    await navigator.share({ files: [made.file], text: wish() }).catch(() => undefined);
  };
  const sendLink = async () => {
    if (!named()) return;
    const url = `${site}${linkFor({ occasion, name: cleanPerson(name, GREETING.name), from: cleanPerson(from, GREETING.from), message: message === OWN ? 0 : message })}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(`${wish()} ${url}`)}`, '_blank', 'noopener');
  };
  const mine = useCallback(() => { history.replaceState(null, '', location.pathname); setSent(null); scrollTo(0, 0); }, []);

  const text = [...shown.rows.map((row) => row.text), shown.name].filter(Boolean).join(' ');
  const screen = <Screen shown={shown} label={put(page.seen, { text })} words={sent ? { hear: open.button, hush: page.hush, again: open.again } : { hear: page.hear, hush: page.hush, again: page.hear }} waits={sent !== null} busy={making !== null || recording !== null} />;

  if (sent) return (
    <div className="fe-open">
      <header><h1>{sent.name ? put(open.title, { name: sent.name }) : open.plain}</h1>{sent.from ? <p>{put(open.lead, { name: sent.from })}</p> : null}</header>
      {screen}
      <p className="fe-do"><button type="button" onClick={mine}>{open.mine}</button></p>
    </div>
  );
  return (
    <div className="fe" data-awake={awake || undefined}>
      <header><h1>{page.h1}</h1><p>{page.lead}</p></header>
      <div className="fe-screen" ref={result}>
        {made ? <video key={made.url} src={made.url} controls playsInline aria-label={put(page.seen, { text })} /> : screen}
        {making !== null ? <div className="fe-making" role="status"><p><b>{put(page.making, { n: making })}</b></p><progress max={100} value={making} aria-label={page.stay} /><p>{page.stay}</p><button type="button" onClick={() => stopper.current?.abort()}>{page.cancel}</button></div> : null}
        {made ? <div className="fe-ready" role="status"><p><b>{page.ready}</b></p><p className="fe-do"><button type="button" className="is-main" onClick={() => void send()}>{page.send}</button><button type="button" onClick={save}>{page.save}</button><button type="button" onClick={() => setMade(null)}>{page.another}</button></p></div> : null}
      </div>
      <form className="fe-form" onSubmit={(event) => { event.preventDefault(); void make(); }}>
        <fieldset><legend>{page.occasion}</legend><div className="fe-chips">{OCCASIONS.filter((one) => one !== 'newyear' || year !== null || occasion === 'newyear').map((one) => <label key={one}><input type="radio" name="occasion" checked={occasion === one} onChange={() => { change(setOccasion)(one); if (message !== OWN) setMessage(0); }} /><span>{words.occasions[one].button}</span></label>)}</div></fieldset>
        <label className="fe-field"><b>{now.who}</b><input ref={nameBox} type="text" value={name} placeholder={now.example} autoComplete="off" enterKeyHint="done" onChange={(event) => change(setName)(typed(event.target.value, GREETING.name))} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } }} /></label>
        <fieldset><legend>{page.message}</legend><div className="fe-messages">
          {now.messages.map((one, i) => <label key={one}><input type="radio" name="message" checked={message === i} onChange={() => change(setMessage)(i)} /><span>{one}</span></label>)}
          <label><input type="radio" name="message" checked={message === OWN} onChange={() => change(setMessage)(OWN)} /><span>{page.own}</span></label>
          {message === OWN ? <textarea rows={3} maxLength={GREETING.message} value={own} aria-label={page.own} placeholder={page.ownHint} onChange={(event) => change(setOwn)(event.target.value)} /> : null}
        </div></fieldset>
        <label className="fe-field"><b>{page.from}</b><input type="text" value={from} placeholder={page.fromExample} autoComplete="off" onChange={(event) => change(setFrom)(typed(event.target.value, GREETING.from))} /></label>
        <section className="fe-more" aria-label={page.more}>
          <h2>{page.more}</h2>
          <div><div><h3>{page.voice}</h3><p>{recording !== null ? put(page.recording, { n: Math.floor(recording) }) : voice ? put(page.voiceReady, { n: Math.round(voice.duration) }) : put(page.voiceHint, { n: GREETING.voice })}</p></div>
            <p className="fe-do">{recording !== null ? <button type="button" className="is-main" onClick={() => recorder.current?.stop()}>{page.stop}</button> : <button type="button" onClick={() => void record()}>{voice ? page.again : page.record}</button>}{voice && recording === null ? <button type="button" onClick={() => change(setVoice)(null)}>{page.remove}</button> : null}</p></div>
          <div><div><h3>{page.photo}</h3><p>{page.photoHint}</p></div>
            <p className="fe-do"><label className="fe-file"><input type="file" accept="image/*" onChange={async (event) => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; const next = await photoFrom(file); if (!next) return setSaid(trouble.photo); change(setPhoto)(next); }} /><span>{page.choose}</span></label>{photo ? <button type="button" onClick={() => change(setPhoto)(null)}>{page.remove}</button> : null}</p></div>
        </section>
        {said ? <p className="fe-said" role="alert">{said}</p> : null}
        <button type="submit" className="fe-make" disabled={making !== null || recording !== null}>{page.make}</button>
        <div className="fe-link"><button type="button" onClick={() => void sendLink()}>{page.link}</button><p>{page.linkHint}</p></div>
        <p className="fe-small">{page.private}</p>
      </form>
    </div>
  );
}
