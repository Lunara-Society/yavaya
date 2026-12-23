'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FILM_ENGINES, HIGGSFIELD_CONSOLE, MUSE, MUSE_ASPECTS, MUSE_MODES, MUSE_MODE_KEYS, type AssetKind, type FilmEngine, type MuseAspect, type MuseMode } from '@/config/film-studio';
import type { ShownAsset, ShownFilm } from '@/app/api/estudio/shared';

/**
 * The studio's page (docs/FILM-STUDIO.md). It decides nothing: what may be
 * asked for, what it costs and who may ask is settled on the server.
 */
type Words = Record<string, string>;
type KeyState = { canSave: boolean; savedAt: string | null };
type Connection = ({ open: true; perSecondUsd: number; spentUsd: number | null } | { open: false; reason: string; detail: string | null }) & { key: KeyState | null };
type Quote = { batchId: string; films: number; eachUsd: number; totalUsd: number };
type Props = { words: Words; assets: ShownAsset[]; films: ShownFilm[]; pageSize: number };

const MOVING = ['submitting', 'queued', 'in_progress', 'saving'];
/** How far along each state is. The provider tells the state and no percentage, so no percentage is shown. */
const ALONG: Record<string, number> = { submitting: 10, queued: 25, in_progress: 60, saving: 90 };
const ASK_EVERY_MS = 5_000;
const NAMES: Record<AssetKind, string> = { image: 'Image', video: 'Video', audio: 'Audio' };
const BETWEEN = /^\s*-{3,}\s*$/m; // A line of only dashes. Try it: https://regex101.com/?regex=%5E%5Cs%2A-%7B3%2C%7D%5Cs%2A%24&testString=---&flags=m
const COPIES = [1, 2, 3, 4];

const dollars = (usd: number) => `US$${usd.toFixed(usd > 0 && usd < 0.1 ? 3 : 2)}`;
const fill = (text: string, values: Record<string, string | number>) => Object.entries(values).reduce((done, [key, value]) => done.replace(`{${key}}`, String(value)), text);

class Refused extends Error {}
async function call<T>(words: Words, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/estudio/${path}`, { ...init, headers: init?.body && typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : init?.headers }).catch(() => null);
  const answer = (await response?.json().catch(() => null)) as ({ ok: boolean; error?: string; details?: { most?: number; detail?: string } } & T) | null;
  if (answer?.ok) return answer;
  const said = fill(words[answer?.error ?? ''] ?? words['error.unexpected']!, { most: answer?.details?.most ?? '' });
  throw new Refused(answer?.details?.detail ? `${said} (${answer.details.detail})` : said);
}
const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

function Choices<T extends string | number>({ name, legend, options, value, say, onChange }: { name: string; legend: string; options: readonly T[]; value: T; say: (option: T) => string; onChange: (option: T) => void }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="fs-choices">
        {options.map((option) => (
          <label key={option}>
            <input type="radio" name={name} checked={option === value} onChange={() => onChange(option)} />
            {say(option)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Picture({ asset }: { asset: ShownAsset }) {
  const address = `/api/estudio/assets/${asset.id}`;
  if (asset.kind === 'video') return <video src={`${address}#t=0.1`} muted playsInline preload="metadata" />;
  // eslint-disable-next-line @next/next/no-img-element -- a private file, never resized: it is judged as it is
  return asset.kind === 'image' ? <img src={address} alt="" loading="lazy" /> : <span className="fs-tag">WAV</span>;
}

/** Where the provider's key goes in. It never comes back out, and the box is emptied whatever happens. */
function KeyBox({ words, state, missing, changed }: { words: Words; state: KeyState; missing: boolean; changed: () => Promise<void> }) {
  const [typing, setTyping] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLInputElement>(null);
  const run = async (init: RequestInit) => {
    setBusy(true);
    setError(null);
    try {
      await call(words, 'key', init);
      setTyping(false);
      setSure(false);
      await changed();
    } catch (problem) {
      setError(problem instanceof Refused ? problem.message : words['error.unexpected']!);
    } finally {
      if (box.current) box.current.value = '';
      setBusy(false);
    }
  };
  if (!typing && !missing)
    return (
      <div className="fs-row">
        {state.savedAt ? <span className="muted">{fill(words['film.key.saved']!, { date: state.savedAt.slice(0, 10) })}</span> : null}
        <button type="button" className="fs-small" onClick={() => setTyping(true)}>
          {words['film.key.change']}
        </button>
        {state.savedAt && !sure ? (
          <button type="button" className="fs-small" onClick={() => setSure(true)}>
            {words['film.key.remove']}
          </button>
        ) : null}
        {sure ? (
          <>
            <button type="button" className="fs-small" disabled={busy} onClick={() => void run({ method: 'DELETE' })}>
              {words['film.key.remove_sure']}
            </button>
            <button type="button" className="fs-small" onClick={() => setSure(false)}>
              {words['film.key.keep']}
            </button>
          </>
        ) : null}
        {error ? <p className="fs-error" role="alert">{error}</p> : null}
      </div>
    );
  return (
    <form
      className="fs-key"
      onSubmit={(event) => {
        event.preventDefault();
        void run({ method: 'PUT', body: JSON.stringify({ key: box.current?.value ?? '' }) });
      }}
    >
      <label className="fs-label" htmlFor="fs-key">
        {words['film.key']}
      </label>
      <p className="muted" id="fs-key-about">
        {words['film.key.about']}
      </p>
      <input id="fs-key" ref={box} type="password" required autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="ID:SECRET" aria-describedby="fs-key-about" />
      <div className="fs-row">
        <button type="submit" className="btn btn-gold" disabled={busy || !state.canSave}>
          {busy ? words['film.key.saving'] : words['film.key.save']}
        </button>
        <a href={HIGGSFIELD_CONSOLE} target="_blank" rel="noreferrer">
          {words['film.key.where']}
        </a>
        {typing ? (
          <button type="button" className="fs-small" onClick={() => setTyping(false)}>
            {words['film.back']}
          </button>
        ) : null}
      </div>
      {error || !state.canSave ? <p className="fs-error" role="alert">{error ?? words['film.error.key_box']}</p> : null}
    </form>
  );
}

export function FilmStudio({ words, assets: firstAssets, films: firstFilms, pageSize }: Props) {
  const w = useCallback((key: string, values: Record<string, string | number> = {}) => fill(words[key] ?? key, values), [words]);
  const [engine, setEngine] = useState<FilmEngine>('muse-video-2');
  const [link, setLink] = useState<Connection | null>(null);
  const [mode, setMode] = useState<MuseMode>('references');
  const [assets, setAssets] = useState(firstAssets);
  const [films, setFilms] = useState(firstFilms);
  const [older, setOlder] = useState(firstFilms.length === pageSize);
  const [picked, setPicked] = useState<string[]>([]);
  const [source, setSource] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [copies, setCopies] = useState(1);
  const [seconds, setSeconds] = useState<number>(MUSE.seconds.usual);
  const [aspect, setAspect] = useState<MuseAspect>('9:16');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asRoxi, setAsRoxi] = useState(true);
  const file = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLElement>(null);

  /** One thing at a time, and whatever goes wrong is said. */
  const doing = async (what: string, act: () => Promise<void>) => {
    setBusy(what);
    setError(null);
    try {
      await act();
    } catch (problem) {
      setError(problem instanceof Refused ? problem.message : w('error.unexpected'));
    } finally {
      setBusy(null);
    }
  };

  const connect = useCallback(async () => {
    setLink(null);
    setLink(await call<Connection>(words, 'connection').catch((problem: Error) => ({ open: false as const, reason: problem.message, detail: null, key: null })));
  }, [words]);
  useEffect(() => {
    void connect();
  }, [connect]);

  // What is being made is asked about while somebody looks; the server goes on by itself when nobody does.
  const moving = films.some((film) => MOVING.includes(film.state));
  useEffect(() => {
    if (!moving) return;
    let gone = false;
    let timer: ReturnType<typeof setTimeout>;
    const again = async () => {
      const answer = await call<{ films: ShownFilm[] }>(words, 'films?ask=1').catch(() => null);
      if (gone) return;
      if (answer) setFilms((before) => merged(before, answer.films));
      timer = setTimeout(() => void again(), ASK_EVERY_MS);
    };
    timer = setTimeout(() => void again(), ASK_EVERY_MS);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [moving, words]);

  // A price is for exactly one request: whatever changes, it is asked for again.
  useEffect(() => setQuote(null), [mode, picked, source, text, copies, seconds, aspect]);

  const { takes, source: wantsSource, ownShape } = MUSE_MODES[mode];
  const byId = useMemo(() => new Map(assets.map((asset) => [asset.id, asset])), [assets]);
  // Only what this way of making takes; and each is called as the text has to call it.
  const chosen = picked.filter((id) => takes[byId.get(id)?.kind as AssetKind] && id !== (wantsSource ? source : null));
  const tagOf = (asset: ShownAsset) => {
    if (wantsSource && asset.id === source) return '▶';
    const same = chosen.filter((id) => byId.get(id)?.kind === asset.kind);
    return same.includes(asset.id) ? `@${NAMES[asset.kind as AssetKind]}${same.indexOf(asset.id) + 1}` : null;
  };
  const usable = (asset: ShownAsset) => Boolean(takes[asset.kind as AssetKind]) || (Boolean(wantsSource) && asset.kind === 'video');
  const press = (asset: ShownAsset) => {
    if (wantsSource && asset.kind === 'video' && (!source || !takes.video)) return setSource(asset.id === source ? null : asset.id);
    if (asset.id === source) return setSource(null);
    setPicked((before) => (before.includes(asset.id) ? before.filter((id) => id !== asset.id) : [...before, asset.id]));
  };

  const prompts = text.split(BETWEEN).map((one) => one.trim()).filter(Boolean);
  const ask = () =>
    doing('quote', async () => {
      const request = { mode, prompts, copies, seconds, aspect, source: wantsSource ? source : null, references: chosen };
      setQuote((await call<{ quote: Quote }>(words, 'films', post({ act: 'quote', request }))).quote);
    });
  const agree = () =>
    doing('confirm', async () => {
      if (!quote) return;
      const { films: made } = await call<{ films: ShownFilm[] }>(words, 'films', post({ act: 'confirm', batchId: quote.batchId, totalUsd: quote.totalUsd }));
      setFilms((before) => merged(before, made));
      setQuote(null);
    });
  const add = (list: FileList | null) =>
    doing('add', async () => {
      for (const one of Array.from(list ?? [])) {
        setBusy(w('film.library.adding', { name: one.name }));
        const type = one.type === 'audio/x-wav' || one.type === 'audio/wave' ? 'audio/wav' : one.type;
        const { asset } = await call<{ asset: ShownAsset }>(words, `assets?title=${encodeURIComponent(one.name)}&roxi=${asRoxi ? 1 : 0}`, { method: 'POST', body: one, headers: { 'Content-Type': type } });
        setAssets((before) => [asset, ...before]);
      }
      if (file.current) file.current.value = '';
    });
  const change = (asset: ShownAsset, how: { roxi?: boolean; removed?: true }) =>
    doing('change', async () => {
      await call(words, `assets/${asset.id}`, { method: 'PATCH', body: JSON.stringify(how) });
      setAssets((before) => (how.removed ? before.filter(({ id }) => id !== asset.id) : before.map((one) => (one.id === asset.id ? { ...one, ...how } : one))));
      if (how.removed) {
        setPicked((before) => before.filter((id) => id !== asset.id));
        setSource((before) => (before === asset.id ? null : before));
      }
    });
  const reuse = (film: ShownFilm) =>
    doing('reuse', async () => {
      const { asset } = await call<{ asset: ShownAsset }>(words, `films/${film.id}`, post({ act: 'reuse' }));
      setAssets((before) => [asset, ...before.filter(({ id }) => id !== asset.id)]);
      setMode('extend');
      setSource(asset.id);
      form.current?.scrollIntoView({ behavior: 'smooth' });
    });
  const stopFilm = (film: ShownFilm) =>
    doing('stop', async () => {
      await call(words, `films/${film.id}`, post({ act: 'stop' }));
      setFilms((before) => before.map((one) => (one.id === film.id ? { ...one, state: 'canceled' } : one)));
    });
  const repeat = (film: ShownFilm) => {
    setMode(film.mode as MuseMode);
    setText(film.prompt);
    setSeconds(film.seconds);
    if (film.aspect !== 'source') setAspect(film.aspect as MuseAspect);
    setPicked(film.inputs.filter((one) => !one.source && byId.has(one.id)).map(({ id }) => id));
    setSource(film.inputs.find((one) => one.source && byId.has(one.id))?.id ?? null);
    form.current?.scrollIntoView({ behavior: 'smooth' });
  };
  const more = () =>
    doing('more', async () => {
      const last = films.at(-1)?.submittedAt;
      if (!last) return;
      const { films: next } = await call<{ films: ShownFilm[] }>(words, `films?before=${encodeURIComponent(last)}`);
      setFilms((before) => merged(before, next));
      setOlder(next.length === pageSize);
    });

  const roxi = assets.filter((asset) => asset.roxi);
  const shelf = (list: ShownAsset[], empty: string) =>
    list.length ? (
      <ul className="fs-grid">
        {list.map((asset) => {
          const tag = tagOf(asset);
          return (
            <li key={asset.id} className="fs-asset">
              <button type="button" className="fs-pick" aria-pressed={Boolean(tag)} aria-label={asset.title} disabled={!usable(asset)} style={usable(asset) ? undefined : { opacity: 0.4 }} onClick={() => press(asset)}>
                <Picture asset={asset} />
                {tag ? <span className="fs-tag">{tag}</span> : null}
              </button>
              <span className="fs-name" title={asset.title}>
                {asset.title}
                {asset.seconds ? ` · ${asset.seconds.toFixed(1)} s` : ''}
              </span>
              <button type="button" className="fs-small" onClick={() => change(asset, { roxi: !asset.roxi })}>
                {w(asset.roxi ? 'film.library.unmark' : 'film.library.mark')}
              </button>
              <button type="button" className="fs-small" onClick={() => change(asset, { removed: true })}>
                {w('film.library.remove')}
              </button>
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="muted">{empty}</p>
    );

  return (
    <>
      <section className="fs-card">
        <Choices name="engine" legend={w('film.engine')} options={FILM_ENGINES} value={engine} say={(one) => w(`film.engine.${one}`)} onChange={setEngine} />
        <p className="muted">{w(`film.engine.${engine}.about`)}</p>
        {engine === 'muse-video-2' ? (
          <div className="fs-row fs-between" aria-live="polite">
            <p>
              <strong>{w('film.connection')}: </strong>
              {link === null ? w('film.connection.asking') : link.open ? w('film.connection.open', { price: dollars(link.perSecondUsd) }) : `${words[link.reason] ?? link.reason}${link.detail ? ` (${link.detail})` : ''}`}
              {link?.open && link.spentUsd !== null ? <> {w('film.connection.spent', { usd: dollars(link.spentUsd) })}</> : null} <span className="muted">{w('film.connection.balance_why')}</span>
            </p>
            <div className="fs-row">
              <a href={HIGGSFIELD_CONSOLE} target="_blank" rel="noreferrer">
                {w('film.connection.balance')}
              </a>
              <button type="button" className="fs-small" onClick={() => void connect()}>
                {w('film.connection.again')}
              </button>
            </div>
          </div>
        ) : null}
        {engine === 'muse-video-2' && link?.key ? <KeyBox words={words} state={link.key} missing={!link.open && ['film.error.no_key', 'film.error.key'].includes(link.reason)} changed={connect} /> : null}
      </section>
      {error ? (
        <p className="fs-error" role="alert">
          {error}
        </p>
      ) : null}
      {engine === 'muse-video-2' ? (
        <div className="fs-columns">
          <section className="fs-card" ref={form}>
            <Choices name="mode" legend={w('film.mode')} options={MUSE_MODE_KEYS} value={mode} say={(one) => w(`film.mode.${one}`)} onChange={setMode} />
            <p className="muted">{w(`film.mode.${mode}.about`)}</p>
            <label className="fs-label" htmlFor="fs-text">
              {w('film.prompt')}
            </label>
            <textarea id="fs-text" value={text} onChange={(event) => setText(event.target.value)} aria-describedby="fs-text-about" />
            <p className="muted" id="fs-text-about">
              {w('film.prompt.about')}
            </p>
            <label className="fs-label" htmlFor="fs-seconds">
              {w('film.seconds')}: {seconds}
            </label>
            <input id="fs-seconds" type="range" min={MUSE.seconds.least} max={MUSE.seconds.most} value={seconds} onChange={(event) => setSeconds(Number(event.target.value))} />
            {ownShape ? (
              <p>
                <strong>{w('film.aspect')}: </strong>
                {w('film.aspect.source')}
              </p>
            ) : (
              <Choices name="aspect" legend={w('film.aspect')} options={MUSE_ASPECTS} value={aspect} say={(one) => one} onChange={setAspect} />
            )}
            <Choices name="copies" legend={w('film.copies')} options={COPIES} value={copies} say={String} onChange={setCopies} />
            {quote ? (
              <div role="status" className="fs-card">
                <p className="fs-price">{w('film.price', { films: quote.films, each: dollars(quote.eachUsd), total: dollars(quote.totalUsd) })}</p>
                <p className="muted">{w('film.price.about')}</p>
                <div className="fs-row">
                  <button type="button" className="btn btn-gold" disabled={Boolean(busy)} onClick={() => void agree()}>
                    {busy === 'confirm' ? w('film.confirming') : w('film.confirm', { total: dollars(quote.totalUsd) })}
                  </button>
                  <button type="button" className="fs-small" onClick={() => setQuote(null)}>
                    {w('film.back')}
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn btn-gold" disabled={Boolean(busy) || !prompts.length} onClick={() => void ask()}>
                {busy === 'quote' ? w('film.quoting') : w('film.quote')}
              </button>
            )}
          </section>
          <section className="fs-card">
            <h2>{w('film.library')}</h2>
            <div className="fs-row">
              <input ref={file} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,video/mp4,audio/wav,audio/x-wav" onChange={(event) => void add(event.target.files)} />
              <button type="button" className="btn btn-gold" disabled={Boolean(busy)} onClick={() => file.current?.click()}>
                {w('film.library.add')}
              </button>
              <label className="fs-row">
                <input type="checkbox" checked={asRoxi} onChange={(event) => setAsRoxi(event.target.checked)} />
                {w('film.library.is_roxi')}
              </label>
            </div>
            <p className="muted" aria-live="polite">
              {busy?.includes(' ') ? busy : w('film.library.types')}
            </p>
            <div className="fs-row fs-between">
              <h3>{w('film.library.roxi')}</h3>
              {roxi.length && takes.image ? (
                <button type="button" className="fs-small" onClick={() => setPicked((before) => [...new Set([...before, ...roxi.filter((asset) => asset.kind === 'image').map(({ id }) => id)])])}>
                  {w('film.library.roxi_all')}
                </button>
              ) : null}
            </div>
            {shelf(roxi, w('film.library.roxi_empty'))}
            <h3>{w('film.library.rest')}</h3>
            {shelf(assets.filter((asset) => !asset.roxi), w('film.library.rest_empty'))}
          </section>
        </div>
      ) : null}
      <section className="fs-card">
        <h2>{w('film.history')}</h2>
        {films.length ? null : <p className="muted">{w('film.history.empty')}</p>}
        <ul className="fs-films">
          {films.map((film) => (
            <li key={film.id} className="fs-film">
              {film.state === 'completed' ? <video src={`/api/estudio/films/${film.id}#t=0.1`} controls playsInline preload="metadata" /> : null}
              <div aria-live="polite">
                <strong>{w(`film.state.${film.state}`)}</strong>
                {MOVING.includes(film.state) ? (
                  <div className="fs-bar">
                    <i style={{ width: `${ALONG[film.state]}%` }} />
                  </div>
                ) : null}
                {film.failure ? <p className="muted">{words[film.failure] ?? film.failure}</p> : null}
                {film.state === 'failed' && film.correlationId ? <p className="muted">{w('film.support', { id: film.correlationId })}</p> : null}
              </div>
              <p className="fs-text">{film.prompt}</p>
              <p className="muted">
                {w(`film.mode.${film.mode}`)} · {film.seconds} s · {film.aspect === 'source' ? w('film.aspect.source') : film.aspect} · {dollars(film.usd)}
                {film.submittedAt ? ` · ${film.submittedAt.slice(0, 16).replace('T', ' ')} UTC` : ''}
              </p>
              <div className="fs-row">
                {film.state === 'completed' ? (
                  <>
                    <a href={`/api/estudio/films/${film.id}?download=1`}>{w('film.download')}</a>
                    <button type="button" className="fs-small" onClick={() => void reuse(film)}>
                      {w('film.reuse')}
                    </button>
                  </>
                ) : null}
                {film.state === 'queued' ? (
                  <button type="button" className="fs-small" onClick={() => void stopFilm(film)}>
                    {w('film.stop')}
                  </button>
                ) : null}
                <button type="button" className="fs-small" onClick={() => repeat(film)}>
                  {w('film.repeat')}
                </button>
              </div>
            </li>
          ))}
        </ul>
        {older ? (
          <button type="button" className="fs-small" onClick={() => void more()}>
            {w('film.history.more')}
          </button>
        ) : null}
      </section>
    </>
  );
}

/** What came now over what there was, the newest first. */
function merged(before: ShownFilm[], now: ShownFilm[]): ShownFilm[] {
  const byId = new Map([...before, ...now].map((film) => [film.id, film]));
  return [...byId.values()].sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''));
}
