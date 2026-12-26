'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { BUS_RULES as R } from '@/config/business-rules';
import { hush, speak, wake } from '@/ui/roxi/aloud';
import { inkOn } from './draw';
import { stopName, toPoint, type Network, type Point } from './network';
import type { Trip } from './plan';
import { Plate } from './plate';
import { progress, type Ahead, type Progress } from './ride';
import { sayBlocks, type Say } from './tell';

/**
 * "Avísame dónde bajarme" (docs/BUS.md). The telephone says where it is to this page and to nobody else. It counts the stops that are left,
 * and rings, shakes and speaks when theirs is coming. It only works with the screen on, and it says so.
 */
const ORDER: readonly Ahead[] = ['riding', 'soon', 'next', 'here', 'passed'];
const SHAKES: Record<Ahead, number[]> = { riding: [], soon: [300, 150, 300], next: [500, 200, 500, 200, 500], here: [900, 200, 900, 200, 900], passed: [900, 200, 900] };
/** So many times in a row away from the road before saying it: one bad reading is nothing. */
const TIMES = 4;

function ring(sound: AudioContext | null, times: number) {
  if (!sound) return;
  void sound.resume();
  for (let i = 0; i < times; i += 1) {
    const [tone, loud] = [sound.createOscillator(), sound.createGain()]; const start = sound.currentTime + i * 0.42;
    tone.type = 'triangle'; tone.frequency.setValueAtTime(784, start); tone.frequency.setValueAtTime(1047, start + 0.14);
    loud.gain.setValueAtTime(0.0001, start); loud.gain.exponentialRampToValueAtTime(0.5, start + 0.03); loud.gain.exponentialRampToValueAtTime(0.0001, start + 0.38);
    tone.connect(loud).connect(sound.destination); tone.start(start); tone.stop(start + 0.4);
  }
}

/** A telephone whose voice fails still counts, rings and shakes. */
const aloud = (text: string, locale: string) => { try { speak([text], locale, () => undefined); } catch { /* The screen says it. */ } };

export function Riding({ say, locale, network, trip, onClose, onMove }: { say: Say; locale: string; network: Network; trip: Trip; onClose: () => void; onMove: (at: Point | null) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [nth, setNth] = useState(0);
  const [between, setBetween] = useState(false);
  const [now, setNow] = useState<Progress | null>(null);
  const [trouble, setTrouble] = useState<'weak' | 'away' | 'denied' | null>(null);
  const sound = useRef<AudioContext | null>(null);
  const told = useRef<Ahead>('riding');
  const before = useRef<number | null>(null);
  const away = useRef(0);
  const ride = trip.rides[nth]!; const line = network.lines[ride.line]!;
  const stop = stopName(network, line, ride.off);
  const count = ride.off - ride.on;

  const tell = useCallback((ahead: Ahead, left: number) => {
    navigator.vibrate?.(SHAKES[ahead]);
    ring(sound.current, ahead === 'soon' ? 2 : 4);
    if (ahead !== 'riding') setTimeout(() => aloud(say(`ride.say_${ahead}`, { n: left, stop }), locale), 900);
  }, [say, stop, locale]);

  useEffect(() => { const page = box.current; page?.showModal(); return () => page?.close(); }, []);
  // From the press of the button, or the telephone does not let it sound.
  useEffect(() => {
    try { sound.current = new AudioContext(); } catch { /* It still shakes and speaks. */ }
    ring(sound.current, 1);
    wake();
    aloud(say('ride.say_start', { n: R.warnStops }), locale);
    return () => { hush(); void sound.current?.close(); };
  }, [say, locale]);
  // The screen does not go off by itself. When they come back from another app it has to be asked for again.
  useEffect(() => {
    let held: { release: () => Promise<void> } | null = null;
    const hold = () => { if (document.visibilityState === 'visible') void navigator.wakeLock?.request('screen').then((lock) => { held = lock; }, () => undefined); };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => { document.removeEventListener('visibilitychange', hold); void held?.release().catch(() => undefined); };
  }, []);
  useEffect(() => {
    if (between || !navigator.geolocation) { if (!between) setTrouble('denied'); return; }
    [told.current, before.current, away.current] = ['riding', null, 0];
    setNow(null);
    const watch = navigator.geolocation.watchPosition(({ coords }) => {
      const here = toPoint(coords.latitude, coords.longitude);
      if (coords.accuracy > R.accuracy) { setTrouble('weak'); return; }
      const next = progress(line, ride.on, ride.off, here, before.current);
      away.current = next.at.off > R.offRoad ? away.current + 1 : 0;
      onMove(here);
      if (away.current) { setTrouble(away.current >= TIMES ? 'away' : null); return; }
      setTrouble(null);
      before.current = next.at.far;
      setNow(next);
      if (ORDER.indexOf(next.ahead) > ORDER.indexOf(told.current)) { told.current = next.ahead; tell(next.ahead, next.left); }
    }, ({ code }) => setTrouble(code === 1 ? 'denied' : 'weak'), { enableHighAccuracy: true, maximumAge: 2_000, timeout: 20_000 });
    return () => { navigator.geolocation.clearWatch(watch); onMove(null); };
  }, [between, line, ride, tell, onMove]);

  const last = nth === trip.rides.length - 1;
  const other = last ? null : network.lines[trip.rides[nth + 1]!.line]!;
  const walk = other ? sayBlocks(say, trip.walks[nth + 1]!.from, trip.walks[nth + 1]!.to) : '';
  const ahead = now?.ahead ?? 'riding';
  const run = line.far[ride.off]! - line.far[ride.on]!;
  const part = now ? Math.max(0, Math.min(1, (now.at.far - line.far[ride.on]!) / run)) : 0;
  return (
    <dialog ref={box} className={`bus-ride is-${between ? 'riding' : ahead}`} aria-label={say('warn')} onCancel={(event) => { event.preventDefault(); onClose(); }} style={{ '--c': line.colour, '--i': inkOn(line.colour) } as CSSProperties}>
      <p className="bus-ride-top"><Plate route={(between && other ? other : line).ref} colour={(between && other ? other : line).colour} /><button type="button" onClick={onClose}>{say('ride.close')}</button></p>
      {between && other ? (
        <div className="bus-ride-say"><strong>{say('step.take', { routes: say('the', { route: other.ref }) })}</strong><p>{walk ? say('step.walk', { blocks: walk, stop: stopName(network, other, trip.rides[nth + 1]!.on) }) : say('step.change_none')}</p></div>
      ) : (
        <div className="bus-ride-say" aria-live="assertive">
          {!now ? <strong>{say(trouble === 'denied' ? 'ride.denied' : trouble === 'away' ? 'ride.before' : 'ride.wait')}</strong>
            : ahead === 'riding' || ahead === 'soon' ? <>{ahead === 'soon' ? <strong>{say('ride.soon')}</strong> : null}<b>{now.left}</b><span>{say(now.left === 1 ? 'ride.left_one' : 'ride.left')}</span></>
            : <strong>{say(`ride.${ahead}`)}</strong>}
        </div>
      )}
      {between ? null : (
        <div className="bus-ride-road" aria-hidden="true">
          <i className="is-done" style={{ width: `${part * 100}%` }} />
          {Array.from({ length: count + 1 }, (_, i) => <i key={i} className={`is-dot${i === count ? ' is-yours' : ''}`} style={{ left: `${((line.far[ride.on + i]! - line.far[ride.on]!) / run) * 100}%` }} />)}
          <i className="is-bus" style={{ left: `${part * 100}%` }} />
        </div>
      )}
      {between ? null : <p className="bus-ride-stops">{now && (ahead === 'riding' || ahead === 'soon') ? <span>{say('ride.now', { stop: stopName(network, line, now.next) })}</span> : null}<span>{say('ride.yours', { stop })}</span></p>}
      {trouble && now && !between ? <p className="bus-ride-trouble" role="status">{say(`ride.${trouble}`)}</p> : null}
      <p className="bus-ride-do">
        {between && other ? <button type="button" onClick={() => { setBetween(false); setNth(nth + 1); }}>{say('ride.boarded', { route: say('the', { route: other.ref }) })}</button>
          : <button type="button" onClick={() => (last ? onClose() : setBetween(true))}>{say('ride.off')}</button>}
      </p>
      <p className="bus-ride-small">{say('ride.keep_on')}</p>
    </dialog>
  );
}
