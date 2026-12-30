'use client';

import { onDemand } from '@/ui/components/on-demand';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BUS_RULES as R } from '@/config/business-rules';
import type { Locale } from '@/i18n/config';
import { canKeep, keepPages, version } from '@/ui/keep-pages';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { hush, speak, whenVoices } from '@/ui/roxi/aloud';
import { ShareOnWhatsApp } from '@/ui/site/share-whatsapp';
import { frameOf, pathOf, place as spot, streets, viewOf, type View } from './draw';
import { Field } from './field';
import { forget, known, remember } from './kept';
import { BusMap, type Drawn } from './map';
import { meters, openNetwork, roadOf, stopName, toPoint, type Network, type Point } from './network';
import { onFoot, plan, type Trip } from './plan';
import { lookFor, openPlaces, type Finder as Places, type Place, type RawPlaces } from './places';
import { Plate } from './plate';
import { asText, byNow, clockOf, fareOf, sayHours, saying, sayStops, steps, type BusWords, type Clock } from './tell';

const Riding = onDemand(() => import('./riding').then(({ Riding: page }) => page));
const FILES = { network: '/bus/managua.json', places: '/bus/managua-lugares.json', shops: '/bus/managua-negocios.json' };
const [PAGE, KIT, MADE_OF] = ['/bus', 'yavaya-bus-1', 'yavaya.bus.hecho'];
/** The map is this much wider than it is high. */
const SHAPE = 1.12;
const HERE = 'here';
const [TYPING_MS, MOVES_MS] = [350, 650];
const json = async <T,>(file: string): Promise<T> => { const got = await fetch(file); if (!got.ok) throw new Error(file); return got.json() as Promise<T>; };
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Goes from what the map shows to what it has to show. */
function useView(target: View): View {
  const [view, setView] = useState(target);
  const now = useRef(target);
  const { x, y, w, h } = target;
  useEffect(() => {
    const from = now.current; const to = { x, y, w, h };
    if (calm()) { now.current = to; setView(to); return; }
    let frame = 0; const start = performance.now();
    const move = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - start) / MOVES_MS)); const e = 1 - (1 - t) ** 3; const mix = (a: number, b: number) => a + (b - a) * e;
      now.current = { x: mix(from.x, to.x), y: mix(from.y, to.y), w: mix(from.w, to.w), h: mix(from.h, to.h) };
      setView(now.current);
      if (t < 1) frame = requestAnimationFrame(move);
    };
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  }, [x, y, w, h]);
  return view;
}

type End = { text: string; place: Place | null };
const NOWHERE: End = { text: '', place: null };
type Answer = { from: Place; to: Place; trips: Trip[]; foot: number | null; clock: Clock };

/** "¿Qué bus me lleva?": everything is worked out here, on the telephone (docs/BUS.md). */
export function Finder({ words, locale, site }: { words: BusWords; locale: Locale; site: string }) {
  const say = useMemo(() => saying(words), [words]);
  const [city, setCity] = useState<{ network: Network; places: Places } | null>(null);
  const [failed, setFailed] = useState(false);
  const raw = useRef<RawPlaces | null>(null);
  const shops = useRef<Places | null>(null);
  const [from, setFrom] = useState(NOWHERE);
  const [to, setTo] = useState(NOWHERE);
  const [more, setMore] = useState<ReadonlyMap<string, Place[]>>(new Map());
  const [recent, setRecent] = useState<Place[]>([]);
  const [note, setNote] = useState<{ from: string | null; to: string | null }>({ from: null, to: null });
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [kept, setKept] = useState(false);
  const result = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [network, places] = await Promise.all([json<Parameters<typeof openNetwork>[0]>(FILES.network), json<RawPlaces>(FILES.places)]);
      raw.current = places;
      const open = openNetwork(network);
      setCity({ network: open, places: openPlaces(places, open) });
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { setRecent(known()); void load(); }, [load]);

  /** What the map knows by that name; the shops, and names that are only partly known, when it knows nothing. */
  const further = useCallback(async (text: string): Promise<Place[]> => {
    if (!city) return [];
    const first = lookFor(city.places, text);
    if (first.length) return first;
    shops.current ??= await json<RawPlaces>(FILES.shops).then((more) => openPlaces(more, null, raw.current!), () => null);
    const found = shops.current ? lookFor(shops.current, text) : [];
    return found.length ? found : lookFor(city.places, text, undefined, true);
  }, [city]);
  const near = (text: string): Place[] | null => { if (!city || !text.trim()) return null; const found = lookFor(city.places, text); return found.length ? found : more.get(text) ?? null; };
  const typed = from.place ? to.text : from.text; const other = from.place ? '' : to.text;
  useEffect(() => {
    const unknown = [typed, other].filter((text) => text.trim().length > 2 && !more.has(text));
    if (!city || !unknown.length) return;
    const late = setTimeout(() => { for (const text of unknown) if (!lookFor(city.places, text).length) void further(text).then((found) => setMore((all) => new Map(all).set(text, found))); }, TYPING_MS);
    return () => clearTimeout(late);
  }, [typed, other, city, further, more]);

  const find = useCallback((a: Place, b: Place) => {
    if (!city) return;
    const clock = clockOf(city.network.zone, new Date());
    const foot = onFoot(a.at, b.at);
    setAnswer({ from: a, to: b, foot, clock, trips: byNow(city.network, plan(city.network, a.at, b.at), clock) });
    for (const one of [a, b]) if (one.kind !== HERE) setRecent(remember(one));
    // Only after it was of use to somebody. The browser has nearly all of it already.
    if (canKeep() && navigator.onLine && localStorage.getItem(MADE_OF) !== version()) void keepPages(KIT, [PAGE], Object.values(FILES)).then(() => { localStorage.setItem(MADE_OF, version()); setKept(true); }, () => undefined);
    setTimeout(() => { result.current?.focus({ preventScroll: true }); result.current?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); }, 60);
  }, [city]);
  const go = async (start = from, end = to) => {
    if (!city) return;
    const [a, b] = await Promise.all([start, end].map(async ({ place, text }) => place ?? (text.trim() ? (await further(text))[0] ?? null : null)));
    const missing = ({ text }: End, place: Place | null | undefined, empty: 'need_from' | 'need_to') => (place ? null : text.trim() ? say('none', { place: text.trim() }) : say(empty));
    setNote({ from: missing(start, a, 'need_from'), to: missing(end, b, 'need_to') });
    if (a) setFrom({ text: a.name, place: a });
    if (b) setTo({ text: b.name, place: b });
    if (a && b) find(a, b); else setAnswer(null);
  };
  // From Roxi, or from somebody's message: what comes after the # never leaves the telephone.
  const asked = useRef(false);
  useEffect(() => {
    if (!city || asked.current) return;
    asked.current = true;
    const said = new URLSearchParams(location.hash.slice(1));
    const [start, end] = [{ text: said.get('de') ?? '', place: null }, { text: said.get('a') ?? '', place: null }];
    if (!start.text && !end.text) return;
    setFrom(start); setTo(end);
    if (start.text && end.text) void go(start, end);
    else void further(start.text || end.text).then(([place]) => { if (place) (start.text ? setFrom : setTo)({ text: place.name, place }); });
    // Once, when the map is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city]);

  const locate = () => {
    if (!navigator.geolocation) { setNote({ ...note, from: say('here_no') }); return; }
    setNote({ ...note, from: say('finding') });
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const at = toPoint(coords.latitude, coords.longitude);
      const far = !city || Math.min(...city.network.stops.map((stop) => meters(stop.at, at))) > R.reach.at(-1)!;
      if (far) { setNote({ ...note, from: say('here_far') }); return; }
      const place = { name: say('here_name'), kind: HERE, at, near: '' };
      const here = { text: place.name, place };
      setNote({ from: null, to: null }); setFrom(here);
      if (to.text.trim()) void go(here, to);
    }, ({ code }) => setNote({ ...note, from: say(code === 1 ? 'here_denied' : 'here_no') }), { enableHighAccuracy: true, maximumAge: 30_000, timeout: 15_000 });
  };
  const chose = (which: 'from' | 'to') => (place: Place) => {
    const end = { text: place.name, place };
    setNote({ ...note, [which]: null });
    if (which === 'from') { setFrom(end); if (to.place) find(place, to.place); } else { setTo(end); if (from.place) find(from.place, place); }
  };
  const swap = () => { setFrom(to); setTo(from); if (from.place && to.place) find(to.place, from.place); };

  return (
    <>
      <form className="bus-ask" noValidate onSubmit={(event) => { event.preventDefault(); void go(); }}>
        <Field say={say} locale={locale} label={say('from')} hint={say('from_hint')} text={from.text} onText={(text) => { setFrom({ text, place: null }); setNote({ ...note, from: null }); }} onPick={chose('from')} options={near(from.text)} recent={recent} note={note.from}>
          <button type="button" className="bus-here" onClick={locate} disabled={!city}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg>{say('here')}</button>
        </Field>
        <button type="button" className="bus-swap" aria-label={say('swap')} onClick={swap}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v15M4 15l4 4 4-4M16 20V5M12 9l4-4 4 4" /></svg></button>
        <Field say={say} locale={locale} label={say('to')} hint={say('to_hint')} text={to.text} onText={(text) => { setTo({ text, place: null }); setNote({ ...note, to: null }); }} onPick={chose('to')} options={near(to.text)} recent={recent} note={note.to} />
        <button type="submit" className="bus-go" disabled={!city}>{say('go')}</button>
        {failed ? <p className="bus-note" role="alert">{say('failed')} <button type="button" className="bus-link" onClick={() => void load()}>{say('retry')}</button></p> : city ? null : <p className="bus-note" role="status">{say('loading')}</p>}
        <p className="bus-small">{say('address')}</p>
        <p className="bus-small">{say('private')}{recent.length ? <> <button type="button" className="bus-link" onClick={() => { forget(); setRecent([]); }}>{say('recent')}: {say('forget').toLowerCase()}</button></> : null}</p>
      </form>
      {answer && city ? (
        <section className="bus-answer" ref={result} tabIndex={-1} aria-label={say('options')}>
          <Found key={`${answer.from.at.join()}${answer.to.at.join()}`} say={say} locale={locale} network={city.network} answer={answer} site={site} />
          {kept ? <p className="bus-small" role="status">{say('kept')}</p> : null}
        </section>
      ) : null}
    </>
  );
}

function Found({ say, locale, network, answer: { from, to, trips, foot, clock }, site }: { say: ReturnType<typeof saying>; locale: Locale; network: Network; answer: Answer; site: string }) {
  const [chosen, setChosen] = useState(0);
  /** Which step the map shows; all of them when it is null. */
  const [step, setStep] = useState<number | null>(null);
  const [riding, setRiding] = useState(false);
  const [bus, setBus] = useState<Point | null>(null);
  const [voice, setVoice] = useState(false);
  const [talking, setTalking] = useState(false);
  const run = useRef<SVGAnimateMotionElement>(null);
  const trip = trips[chosen];
  const frame = useMemo(() => frameOf(network), [network]);
  const [city, water] = useMemo(() => [streets(network, frame), network.water.map((ring) => pathOf(frame, ring))], [network, frame]);
  const told = useMemo(() => (trip ? steps(say, network, trip, to.name) : []), [say, network, trip, to.name]);
  const drawn = useMemo((): Drawn => {
    const ends = [{ at: spot(frame, from.at), kind: 'from' as const }, { at: spot(frame, to.at), kind: 'to' as const, text: to.name }];
    if (!trip) return { roads: [], walks: [pathOf(frame, [from.at, to.at])], dots: [], marks: ends };
    const rides = trip.rides.map((ride) => ({ ride, line: network.lines[ride.line]! }));
    return {
      roads: rides.map(({ ride, line }) => ({ d: pathOf(frame, roadOf(line, ride.on, ride.off)), colour: line.colour })),
      walks: trip.walks.map(({ from: a, to: b }) => pathOf(frame, [a, b])),
      dots: rides.flatMap(({ ride, line }) => line.stops.slice(ride.on, ride.off + 1).map((stop) => ({ at: spot(frame, network.stops[stop]!.at), colour: line.colour }))),
      marks: [...[...ends].reverse(), ...rides.flatMap(({ ride, line }) => [ride.on, ride.off].map((nth) => ({ at: spot(frame, network.stops[line.stops[nth]!]!.at), kind: 'on' as const, text: stopName(network, line, nth) }))).filter(({ at: [x, y], text }, i, all) => all.findIndex((one) => one.text === text && one.at[0] === x && one.at[1] === y) === i)],
    };
  }, [frame, network, trip, from, to]);
  const target = useMemo(() => viewOf(frame, step !== null && told[step] ? told[step].points : [from.at, to.at, ...told.flatMap(({ points }) => points)], SHAPE, step === null ? undefined : 520), [frame, step, told, from, to]);
  const view = useView(target);
  useEffect(() => { setStep(null); }, [chosen]);
  useEffect(() => whenVoices(locale, setVoice), [locale]);
  useEffect(() => () => hush(), []);
  // The bus goes over its road once: which way it goes is seen at a glance.
  useEffect(() => { if (trip && !calm()) { const late = setTimeout(() => run.current?.beginElement(), MOVES_MS); return () => clearTimeout(late); } return undefined; }, [trip]);
  const move = useCallback((at: Point | null) => setBus(at), []);

  if (!trip) return (
    <div className="bus-none">
      {foot ? <h2>{say('walk_it', { n: foot })}</h2> : <><h2>{say('no_trip')}</h2><p>{say('no_trip_why')}</p></>}
      <BusMap view={view} rest={target} streets={city} water={water} drawn={drawn} label={say('map.label')} lake={say('map.lake')} up={say('map.up')} />
    </div>
  );
  const main = network.lines[trip.rides[0]!.line]!;
  /** What stands behind the windscreens: the buses to take, or the ones that are as good. */
  const cards = trip.rides.length > 1 ? trip.rides.map(({ line }) => line) : [trip.rides[0]!.line, ...trip.rides[0]!.also.map(({ line }) => line)];
  const fare = formatLocalPrice(fareOf(network, trip), 'NIO', locale);
  const text = asText(say, told, to.name, `${site}${PAGE}#a=${encodeURIComponent(to.name)}`);
  const talk = () => { if (talking) { hush(); setTalking(false); return; } setTalking(true); speak(told.map(({ text: line, small }) => [line, ...small].join(' ')), locale, () => setTalking(false)); };
  return (
    <>
      <div className="bus-look">
        <BusMap view={view} rest={target} streets={city} water={water} drawn={drawn} label={say('map.label')} lake={say('map.lake')} up={say('map.up')}>
          {(u) => (bus ? <g transform={`translate(${spot(frame, bus).join(' ')}) scale(${u})`}><circle className="bus-me" r="8" /></g>
            : <g key={`${chosen}`} className="bus-goes" opacity="0"><set attributeName="opacity" to="1" begin="goes.begin" end="goes.end" /><g transform={`scale(${u})`}><rect x="-13" y="-6" width="26" height="12" rx="3.5" /><path d="M8-4v8" /></g><animateMotion id="goes" ref={run} dur="3.6s" begin="indefinite" rotate="auto" path={drawn.roads[0]?.d ?? 'M0 0'} calcMode="linear" /></g>)}
        </BusMap>
        {step === null ? null : <button type="button" className="bus-all-map" onClick={() => setStep(null)}>{say('map.all')}</button>}
      </div>
      <div className="bus-told">
        {foot ? <p className="bus-foot">{say('walk_it', { n: foot })}</p> : null}
        {trips.length > 1 ? (
          <div className="bus-options" role="group" aria-label={say('options')}>
            {trips.map((one, i) => (
              <button key={one.rides.map(({ line }) => line).join()} type="button" aria-pressed={i === chosen} onClick={() => setChosen(i)}>
                <span>{one.rides.map(({ line }) => <Plate key={line} route={network.lines[line]!.ref} colour={network.lines[line]!.colour} />)}</span>
                <b>{say('minutes', { n: one.minutes })}</b><small>{say(one.rides.length > 1 ? 'change' : 'direct')}</small>
              </button>
            ))}
          </div>
        ) : null}
        <div className="bus-glass">
          <div style={{ '--n': cards.length === 4 ? 2 : Math.min(cards.length, 3) } as React.CSSProperties}>{cards.map((id) => <span key={`${chosen}-${id}`} className="bus-card"><Plate large route={network.lines[id]!.ref} colour={network.lines[id]!.colour} /><em>{network.lines[id]!.to}</em></span>)}</div>
        </div>
        <p className="bus-sum"><b>{say('minutes', { n: trip.minutes })}</b><span>{say('in_all')}</span><span>{sayStops(say, trip.rides.reduce((sum, { on, off }) => sum + off - on, 0))}</span><span>{say('fare')} {fare}</span></p>
        <ol className="bus-steps" style={{ '--c': main.colour } as React.CSSProperties}>
          {told.map(({ kind, text: line, small, ride }, i) => {
            const one = trip.rides[ride]!; const road = network.lines[one.line]!;
            const hours = kind === 'take' ? sayHours(say, road, one.on, clock) : null;
            return (
              <li key={i} className={`is-${kind}`} style={kind === 'take' ? { '--c': road.colour } as React.CSSProperties : undefined}>
                <button type="button" aria-pressed={step === i} onClick={() => setStep(step === i ? null : i)}><strong>{line}</strong>{small.map((more) => <span key={more}>{more}</span>)}</button>
                {hours ? <p className={`bus-hours is-${hours.state}`}>{hours.text}</p> : null}
                {kind === 'take' ? <details><summary>{say('see_stops')}</summary><ol>{road.stops.slice(one.on, one.off + 1).map((_, n) => <li key={n}>{stopName(network, road, one.on + n)}</li>)}</ol><p><Link href={`${PAGE}/${road.ref.toLowerCase()}`}>{say('route.title', { route: road.ref })}</Link></p></details> : null}
              </li>
            );
          })}
        </ol>
        <p className="bus-do">
          <button type="button" className="bus-go" onClick={() => setRiding(true)}>{say('warn')}</button>
          <ShareOnWhatsApp text={text} label={say('share')} />
          {voice ? <button type="button" className="bus-quiet" onClick={talk}>{say(talking ? 'hush' : 'hear')}</button> : null}
        </p>
      </div>
      {riding ? <Riding say={say} locale={locale} network={network} trip={trip} onClose={() => setRiding(false)} onMove={move} /> : null}
    </>
  );
}
