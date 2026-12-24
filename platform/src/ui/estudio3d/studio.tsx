'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FINISHES, LENGTHS, SET_KEYS, SET_OF, SHAPE_KEYS, SHAPES, TEXT_MAX, TINT_KEYS, TINTS, type Finish, type Length, type SetKey, type ShapeKey, type TintKey } from '@/config/studio-3d';
import { say, type StudioWords } from '@/i18n/studio-3d';
import type { Tune } from './music';
import type { Workshop } from './workshop';

/**
 * The studio, on the member's own telephone (docs/STUDIO-3D.md). Above, the
 * set, always as it will come out; below, what can be chosen. Nothing that is
 * put here is sent anywhere: the photos, the voice and the video stay on the
 * telephone, and are gone when the page is closed.
 */
export type OwnListing = { id: string; title: string; price: string; cover: string };
type Words = Record<'name' | 'line' | 'price' | 'contact', string>;
type Making = { kind: 'film' | 'photo'; done: number; all: number; began: number } | null;
type Result = { url: string; file: File; film: boolean; oddSound: boolean } | null;

const TUNE_KEYS: readonly Tune[] = ['marimba', 'guitarra', 'noche', 'none'];
const FINISH_KEYS = Object.keys(FINISHES) as Finish[];
const PHOTO_SIDE = 1600;
/** Where the words wait for the next visit: they are short and dull to write twice. */
const KEPT = 'yavaya.estudio3d.words';

async function opened(source: Blob): Promise<HTMLCanvasElement> {
  const picture = await createImageBitmap(source, { imageOrientation: 'from-image' });
  const k = Math.min(1, PHOTO_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.max(1, Math.round(picture.width * k)), Math.max(1, Math.round(picture.height * k))];
  const pen = canvas.getContext('2d')!;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas;
}

export function Studio({ words: said, listings }: { words: Pick<StudioWords, 'sets' | 'tints' | 'shapes' | 'tunes' | 'ui'>; listings: readonly OwnListing[] }) {
  const { ui } = said;
  const canvas = useRef<HTMLCanvasElement>(null);
  const shop = useRef<Workshop | null>(null);
  const stopper = useRef<AbortController | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'old' | 'broken'>('loading');
  const [round, setRound] = useState(0);
  const [set, choose] = useState<SetKey>('valla');
  const [tint, setTint] = useState<TintKey>('terracota');
  const [shape, setShape] = useState<ShapeKey>('tall');
  const [seconds, setSeconds] = useState<Length>(10);
  const [texts, setTexts] = useState<Words>({ name: '', line: '', price: '', contact: '' });
  const [photos, setPhotos] = useState<{ canvas: HTMLCanvasElement; url: string }[]>([]);
  const [tune, setTune] = useState<Tune>('marimba');
  const [voice, setVoice] = useState<AudioBuffer | null>(null);
  const [recording, setRecording] = useState<number | null>(null);
  const [finish, setFinish] = useState<Finish>('quick');
  const [t, setTime] = useState(10);
  const [playing, setPlaying] = useState(false);
  const [making, setMaking] = useState<Making>(null);
  const [result, setResult] = useState<Result>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const most = SET_OF[set].photos;

  // What was written last time.
  useEffect(() => {
    try {
      const kept = JSON.parse(localStorage.getItem(KEPT) ?? 'null') as Partial<Words> | null;
      if (kept) setTexts((now) => ({ ...now, ...Object.fromEntries(Object.entries(kept).filter(([key, value]) => key in now && typeof value === 'string')) }));
    } catch { /* A private window keeps nothing, and that is fine. */ }
  }, []);

  useEffect(() => {
    let left = false;
    setState('loading');
    (async () => {
      const { openWorkshop } = await import('./workshop');
      if (left || !canvas.current) return;
      const own = await openWorkshop(canvas.current, { onTime: setTime, onPlaying: setPlaying, onBroken: () => setState('broken') });
      if (left) return own.close();
      shop.current = own;
      setState('ready');
    })().catch((error) => {
      console.error('studio 3d', error);
      if (!left) setState('old');
    });
    return () => {
      left = true;
      stopper.current?.abort();
      shop.current?.close();
      shop.current = null;
    };
  }, [round]);

  // The set is built again a moment after the last change, and stays at its end: that is what an ad is judged by.
  const busy = making !== null;
  useEffect(() => {
    if (state !== 'ready' || busy) return;
    const wait = setTimeout(() => {
      const shown = { ...texts, name: texts.name.trim() || ui.nameHint };
      shop.current?.set({ set, tint, shape, seconds, words: shown, photos: photos.slice(0, most).map((one) => one.canvas) }, seconds);
      setTime(seconds);
    }, 260);
    return () => clearTimeout(wait);
  }, [state, busy, set, tint, shape, seconds, texts, photos, most, ui.nameHint]);

  useEffect(() => {
    if (!busy) return;
    const stay = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', stay);
    return () => window.removeEventListener('beforeunload', stay);
  }, [busy]);

  const write = (key: keyof Words, value: string) => {
    const next = { ...texts, [key]: value };
    setTexts(next);
    try { localStorage.setItem(KEPT, JSON.stringify(next)); } catch { /* As above. */ }
  };

  const take = useCallback(async (sources: readonly Blob[], alone = false) => {
    setTrouble(null);
    const made = await Promise.all(sources.map((source) => opened(source).catch(() => null)));
    if (made.some((one) => !one)) setTrouble(ui.badPhoto);
    const good = made.flatMap((one) => (one ? [{ canvas: one, url: one.toDataURL('image/jpeg', 0.6) }] : []));
    if (good.length) setPhotos((now) => (alone ? good : [...now, ...good]).slice(-4));
  }, [ui.badPhoto]);

  const bring = async (id: string) => {
    const listing = listings.find((one) => one.id === id);
    if (!listing) return;
    const next = { ...texts, name: listing.title.slice(0, TEXT_MAX.name), price: listing.price.slice(0, TEXT_MAX.price) };
    setTexts(next);
    const answer = await fetch(listing.cover).catch(() => null);
    if (answer?.ok) await take([await answer.blob()], true);
    else setTrouble(ui.badPhoto);
  };

  const record = async () => {
    setTrouble(null);
    shop.current?.show(seconds);
    const ear = await navigator.mediaDevices?.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch(() => null);
    if (!ear) return setTrouble(ui.voiceDenied);
    const own = new MediaRecorder(ear);
    const parts: Blob[] = [];
    const began = performance.now();
    setRecording(0);
    const clock = setInterval(() => {
      const now = (performance.now() - began) / 1000;
      setRecording(now);
      if (now > seconds && own.state === 'recording') own.stop();
    }, 200);
    own.ondataavailable = (event) => parts.push(event.data);
    own.onstop = async () => {
      clearInterval(clock);
      ear.getTracks().forEach((track) => track.stop());
      setRecording(null);
      const { trimmed, RATE } = await import('./music');
      const heard = await new Blob(parts, { type: own.mimeType }).arrayBuffer().then((data) => new OfflineAudioContext(1, RATE, RATE).decodeAudioData(data)).catch(() => null);
      const clean = heard && trimmed(heard, seconds - 0.6);
      if (!clean) return setTrouble(ui.voiceNone);
      setVoice(clean);
    };
    recorder.current = own;
    own.start();
  };

  const make = async (kind: 'film' | 'photo') => {
    if (!shop.current) return;
    setTrouble(null);
    drop();
    stopper.current = new AbortController();
    const { signal } = stopper.current;
    const began = performance.now();
    setMaking({ kind, done: 0, all: 1, began });
    // At once: a telephone that is busy filming never finishes a smooth scroll.
    top.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    const tell = (done: number, all: number) => setMaking({ kind, done, all, began });
    try {
      const made = kind === 'film' ? await shop.current.film({ tune, voice }, finish, signal, tell) : await shop.current.photograph(t, signal, tell);
      const file = new File([made.file], made.name, { type: made.file.type });
      setResult({ url: URL.createObjectURL(file), file, film: kind === 'film', oddSound: made.oddSound });
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        console.error('studio 3d make', error);
        const { CannotFilm } = await import('./make');
        setTrouble(error instanceof CannotFilm ? ui.cannotFilm : ui.failed);
      }
    } finally {
      setMaking(null);
    }
  };
  const drop = () => setResult((now) => { if (now) URL.revokeObjectURL(now.url); return null; });
  const share = async () => { if (result) await navigator.share({ files: [result.file] }).catch(() => undefined); };
  const canShare = Boolean(result) && typeof navigator !== 'undefined' && Boolean(navigator.canShare?.({ files: [result!.file] }));

  const spent = making ? (performance.now() - making.began) / 1000 : 0;
  const left = making && making.done >= 4 ? (spent / making.done) * (making.all - making.done) : null;
  const { width, height } = SHAPES[shape];
  const text = (key: keyof Words, label: string, hint: string) => (
    <label className="e3-text" data-wide={key === 'line' || key === 'contact' || undefined}>
      <span>{label}</span>
      <input type="text" value={texts[key]} placeholder={hint} maxLength={TEXT_MAX[key]} onChange={(event) => write(key, event.target.value)} autoComplete="off" />
    </label>
  );

  return (
    <div className="e3" ref={top} data-making={busy || undefined}>
      <div className="e3-stage">
        <div className="e3-frame" style={{ aspectRatio: `${width} / ${height}`, '--shape': width / height } as React.CSSProperties}>
          <canvas key={round} ref={canvas} role="img" aria-label={`${ui.stage}: ${said.sets[set].name}`} />
          {state === 'loading' ? <p className="e3-note" role="status">{ui.loading}</p> : null}
          {state === 'old' ? <p className="e3-note" role="alert">{ui.tooOld}</p> : null}
          {state === 'broken' ? (
            <div className="e3-note" role="alert">
              <p>{ui.broken}</p>
              <button type="button" className="btn btn-gold" onClick={() => setRound((n) => n + 1)}>{ui.retry}</button>
            </div>
          ) : null}
          {result ? (
            result.film ? <video className="e3-result" controls playsInline loop autoPlay src={result.url} /> : (
              // eslint-disable-next-line @next/next/no-img-element -- Made a moment ago on this telephone.
              <img className="e3-result" src={result.url} alt={ui.photoReady} />
            )
          ) : null}
        </div>

        {making ? (
          <div className="e3-making" role="status">
            <p><b>{making.kind === 'film' ? ui.making : ui.makingPhoto}</b><span>{Math.floor((making.done / making.all) * 100)}%</span></p>
            <progress max={making.all} value={making.done} aria-label={ui.making} />
            <p className="e3-small">{left === null ? ui.measuring : left > 60 ? say(ui.left, { n: Math.ceil(left / 60) }) : ui.leftLong} {ui.keepOpen}</p>
            <button type="button" className="btn btn-line" onClick={() => stopper.current?.abort()}>{ui.cancel}</button>
          </div>
        ) : result ? (
          <div className="e3-made">
            <p role="status"><b>{result.film ? ui.ready : ui.photoReady}</b></p>
            <div className="e3-row">
              <a className="btn btn-gold" href={result.url} download={result.file.name}>{ui.save}</a>
              {canShare ? <button type="button" className="btn btn-line" onClick={share}>{ui.share}</button> : null}
              <button type="button" className="btn btn-line" onClick={drop}>{ui.more}</button>
            </div>
            {result.oddSound ? <p className="e3-small">{ui.oddSound}</p> : null}
          </div>
        ) : (
          <div className="e3-play">
            <button type="button" className="btn btn-line" disabled={state !== 'ready'} onClick={() => (playing ? shop.current?.stop() : shop.current?.play({ tune, voice }))}>{playing ? ui.stopPlay : ui.play}</button>
            <input type="range" min={0} max={seconds} step={0.05} value={Math.min(t, seconds)} aria-label={ui.moment} disabled={state !== 'ready'} onChange={(event) => { const now = Number(event.target.value); setTime(now); shop.current?.show(now); }} />
          </div>
        )}
        {trouble ? <p className="e3-trouble" role="alert">{trouble}</p> : null}
      </div>

      <fieldset className="e3-board" disabled={busy || result !== null}>
        <section>
          <h2>{ui.scene}</h2>
          <div className="e3-sets" role="radiogroup" aria-label={ui.scene}>
            {SET_KEYS.map((key) => (
              <label key={key}>
                <input type="radio" name="set" checked={set === key} onChange={() => choose(key)} />
                {/* eslint-disable-next-line @next/next/no-img-element -- Small, ours, and already the right size. */}
                <img src={`/estudio/${key}.webp`} alt="" width={216} height={288} loading="lazy" />
                <b>{said.sets[key].name}</b>
              </label>
            ))}
          </div>
          <p className="e3-small">{said.sets[set].line}</p>
        </section>

        <section>
          <h2>{ui.photos}</h2>
          <p className="e3-small">{most > 1 ? say(ui.photosMany, { n: most }) : ui.photosOne} {ui.yours}</p>
          <div className="e3-photos">
            {photos.map((photo, i) => (
              <div key={photo.url.slice(-60) + i} data-out={i >= most || undefined}>
                {/* eslint-disable-next-line @next/next/no-img-element -- The member's own, on their telephone. */}
                <img src={photo.url} alt="" />
                <button type="button" aria-label={ui.removePhoto} onClick={() => setPhotos((now) => now.filter((_, at) => at !== i))}>×</button>
              </div>
            ))}
            {photos.length < 4 ? (
              <label className="e3-add">
                <input type="file" accept="image/*" multiple={most > 1} onChange={(event) => { const files = [...(event.target.files ?? [])].slice(0, 4); event.target.value = ''; void take(files, most === 1); }} />
                <span aria-hidden="true">+</span>
                {ui.addPhoto}
              </label>
            ) : null}
          </div>
          {listings.length ? (
            <label className="e3-text">
              <span>{ui.fromListing}</span>
              <select value="" onChange={(event) => void bring(event.target.value)}>
                <option value="">{ui.fromListingNone}</option>
                {listings.map((one) => <option key={one.id} value={one.id}>{one.title}</option>)}
              </select>
            </label>
          ) : null}
        </section>

        <section>
          <h2>{ui.words}</h2>
          <div className="e3-texts">
            {text('name', ui.name, ui.nameHint)}
            {text('price', ui.price, ui.priceHint)}
            {text('line', ui.line, ui.lineHint)}
            {text('contact', ui.contact, ui.contactHint)}
          </div>
        </section>

        <section>
          <h2>{ui.style}</h2>
          <div className="e3-tints" role="radiogroup" aria-label={ui.color}>
            {TINT_KEYS.map((key) => (
              <label key={key} style={{ '--a': TINTS[key].pale, '--b': TINTS[key].main, '--c': TINTS[key].deep } as React.CSSProperties}>
                <input type="radio" name="tint" checked={tint === key} onChange={() => setTint(key)} />
                <i aria-hidden="true" />
                {said.tints[key]}
              </label>
            ))}
          </div>
          <div className="e3-pick" role="radiogroup" aria-label={ui.shape}>
            {SHAPE_KEYS.map((key) => (
              <label key={key}>
                <input type="radio" name="shape" checked={shape === key} onChange={() => setShape(key)} />
                <b>{said.shapes[key].name}</b>
                <span>{said.shapes[key].line}</span>
              </label>
            ))}
          </div>
          <div className="e3-pick" role="radiogroup" aria-label={ui.length}>
            {LENGTHS.map((n) => (
              <label key={n}>
                <input type="radio" name="seconds" checked={seconds === n} onChange={() => setSeconds(n)} />
                <b>{say(ui.seconds, { n })}</b>
              </label>
            ))}
          </div>
        </section>

        <section>
          <h2>{ui.sound}</h2>
          <div className="e3-pick" data-pairs role="radiogroup" aria-label={ui.music}>
            {TUNE_KEYS.map((key) => (
              <label key={key}>
                <input type="radio" name="tune" checked={tune === key} onChange={() => setTune(key)} />
                <b>{said.tunes[key]}</b>
              </label>
            ))}
          </div>
          <div className="e3-voice">
            <p><b>{ui.voice}</b> <span className="e3-small">{voice ? say(ui.voiceReady, { n: voice.duration.toFixed(1) }) : ui.voiceHint}</span></p>
            <div className="e3-row">
              {recording === null ? (
                <button type="button" className="btn btn-line" onClick={() => void record()}>{voice ? ui.again : ui.record}</button>
              ) : (
                <button type="button" className="btn btn-gold" onClick={() => recorder.current?.stop()}>{ui.stopRecord} · {say(ui.recording, { n: `${Math.floor(recording)} s` })}</button>
              )}
              {voice && recording === null ? <button type="button" className="btn btn-line" onClick={() => setVoice(null)}>{ui.removeVoice}</button> : null}
            </div>
          </div>
        </section>

        <section>
          <h2>{ui.make}</h2>
          <div className="e3-pick" role="radiogroup" aria-label={ui.finish}>
            {FINISH_KEYS.map((key) => (
              <label key={key}>
                <input type="radio" name="finish" checked={finish === key} onChange={() => setFinish(key)} />
                <b>{ui[key]}</b>
                <span>{key === 'quick' ? ui.quickLine : ui.fineLine}</span>
              </label>
            ))}
          </div>
          <div className="e3-go">
            <button type="button" className="btn btn-gold" disabled={state !== 'ready' || recording !== null} onClick={() => void make('film')}>{ui.film}</button>
            <button type="button" className="btn btn-line" disabled={state !== 'ready' || recording !== null} onClick={() => void make('photo')}>{ui.photo}</button>
          </div>
        </section>
      </fieldset>
    </div>
  );
}
