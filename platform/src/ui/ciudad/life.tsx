'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from '@/ui/site/icons';
import { ears } from './ears';
import { choose, listening } from './listening';
import { afterwards, keepQuiet, keptQuiet, sparing } from './quiet';

export type Way = { label: string; href: string };
export type Spot = { key: string; href: string; name: string; what: string; open: string; ways: Way[] };
export type Words = Record<string, string>;
/** What the page and the walk through the city (explore.tsx) ask of what is drawn: to look again, to take a larger picture, and to light the place that was chosen. */
export type Drawn = { look: () => void; wider: (picture: HTMLImageElement) => void | Promise<void>; light: (house: string | null) => void };
const NOTHING: Drawn = { look: () => {}, wider: () => {}, light: () => {} };

const Explore = dynamic(() => import('./explore').then((module) => module.Explore), { ssr: false });

/**
 * The city moves (alive.ts), and can be walked through (explore.tsx): docs/LOOK.md, "Life". Everything here comes after the page
 * is already whole: the picture, the names and where they lead are the server's. It stops for good when somebody presses
 * "Detener el movimiento", and never begins for whoever asked their telephone for less of it.
 */
export function Life({ places, words }: { places: Spot[]; words: Words }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawn = useRef<Drawn>(NOTHING);
  const [quiet, setQuiet] = useState<boolean | null>(null);
  const [can, setCan] = useState(false);
  const sounds = useSyncExternalStore(listening.follow, listening.get, listening.none);
  const [exploring, setExploring] = useState<false | 'whole' | string>(false);

  useEffect(() => setQuiet(keptQuiet()), []);

  // What is chosen on the first screen is answered before the next page is here: its light turns to gold. What a pointer or the
  // keyboard is on is lit as well, as far as it is only being looked at.
  useEffect(() => {
    const scene = canvas.current?.parentElement;
    if (!scene) return;
    const mark = (name: string, house?: string) => scene.querySelectorAll<HTMLElement>('[data-house]').forEach((one) => one.classList.toggle(name, one.dataset.house === house));
    const on = (event: Event) => (event.target as Element).closest?.('.cy-tag')?.closest<HTMLElement>('li')?.dataset.house;
    const going = (event: MouseEvent) => { const house = on(event); if (house && !event.metaKey && !event.ctrlKey && !event.shiftKey) { mark('is-going', house); drawn.current.light(house); } };
    const near = (event: Event) => { if (!(event instanceof PointerEvent) || event.pointerType === 'mouse') mark('is-near', on(event)); };
    // Back from that page, the city is as it was.
    const back = () => { mark('is-going'); mark('is-near'); drawn.current.light(null); };
    scene.addEventListener('click', going);
    for (const one of ['pointerover', 'pointerleave', 'focusin', 'focusout']) scene.addEventListener(one, near);
    window.addEventListener('pageshow', back);
    back();
    return () => { scene.removeEventListener('click', going); for (const one of ['pointerover', 'pointerleave', 'focusin', 'focusout']) scene.removeEventListener(one, near); window.removeEventListener('pageshow', back); };
  }, []);

  // What moves comes last, after everything that somebody is waiting for, and not at all to whoever is saving data.
  useEffect(() => {
    const paper = canvas.current;
    if (quiet !== false || !paper || sparing()) return;
    let [over, end] = [false, () => {}];
    void (async () => {
      await afterwards();
      const { alive } = await import('./alive');
      if (!over) end = alive(paper, drawn, () => setCan(true));
    })().catch(() => { /* Without it the city stays still. */ });
    return () => { over = true; end(); };
  }, [quiet]);

  // The crickets and the lake are of the city: they are heard while it is in sight, also where it stands still.
  useEffect(() => {
    const scene = canvas.current?.parentElement;
    if (!scene) return;
    const tell = (seen: boolean) => { ears.seen = seen; ears.near?.(seen); };
    const watch = new IntersectionObserver(([one]) => tell(one?.isIntersecting ?? true), { threshold: 0.08 });
    watch.observe(scene);
    return () => { watch.disconnect(); tell(false); };
  }, []);
  const hush = () => { const next = !quiet; keepQuiet(next); setQuiet(next); };
  return (
    <>
      {/* A canvas that has given its place up cannot draw again, so each time it is a new one. */}
      <canvas key={String(quiet)} ref={canvas} className="cy-life" aria-hidden="true" />
      <div className="cy-hand">
        <button type="button" className="cy-round is-explore" onClick={() => setExploring('whole')} aria-label={words.explore}><Icon name="explore" /><span>{words.explore}</span></button>
        <div>
        {quiet === null ? null : <button type="button" className="cy-round is-quiet" data-ear="" onClick={() => choose(!sounds)} aria-pressed={sounds} aria-label={sounds ? words['sound.off'] : words['sound.on']}><Icon name={sounds ? 'sound' : 'silent'} /></button>}
        {can || quiet ? <button type="button" className="cy-round is-quiet" data-ear="" onClick={hush} aria-label={quiet ? words.alive : words.still}><Icon name={quiet ? 'play' : 'pause'} /></button> : null}
        </div>
      </div>
      {exploring ? <Explore places={places} words={words} drawn={drawn} onLeave={() => setExploring(false)} /> : null}
    </>
  );
}
