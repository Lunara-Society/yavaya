'use client';

import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/ui/site/icons';
import type { Drawn, Spot, Words } from './life';
import { MINIATURE, MINIATURE_WIDTH, PICTURE, PLACES } from './places';

const WHOLE = 1;
/** How near somebody goes to one place. */
const TO_A_PLACE = 2;
/** How near somebody may go: as far as the largest picture still has something to show on this screen. */
const nearest = (tall: number): number => Math.min(3.4, Math.max(TO_A_PLACE, WIDEST / PICTURE.ratio / (tall * Math.min(3, window.devicePixelRatio || 1) * 0.6)));
/** Farther than this it was a drag, and the place under the finger when it ends is not opened. */
const DRAG = 8;
const WIDEST = 3840;
type Camera = { x: number; y: number; zoom: number };
const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));
/** How far down the screen the ground of a chosen place is left. */
const FOOT = 0.5;
/** The three parts of a miniature, from the ground up. */
const PARTS = ['-a', '-b', '-c', ''] as const;

/**
 * A walk through the city (docs/LOOK.md, "Explorar"): it is moved with a finger, brought nearer with two, and every place can be
 * touched, one after the other in the row below too, for whoever does not want to look for them. A place that is touched here
 * does not open at once as on the first screen: its building rises from the ground, in parts, with what can be done in it.
 *
 * It borrows the scene that is already there (scene.tsx): the same picture, names and lights, grown to the whole screen. The
 * telephone's own "back" leaves it, Escape leaves it, and whoever leaves is where they were.
 */
export function Explore({ places, words, drawn, onLeave }: { places: Spot[]; words: Words; drawn: RefObject<Drawn>; onLeave: () => void }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [moved, setMoved] = useState(false);
  /** At either end of how near and how far one can go. */
  const [ends, setEnds] = useState({ far: true, near: false });
  /** How much of the picture's width there is: a telephone has only seen the middle of it, and the rest is on its way. */
  const reach = useRef<readonly [number, number]>([0, 1]);
  const camera = useRef<Camera>({ x: 0.5, y: 0.55, zoom: WHOLE });
  const flight = useRef(0);
  const closer = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<HTMLElement | null>(null);

  /**
   * Puts the city under the camera, and never shows where the picture ends. The ground and its light are made larger, which a
   * telephone does by itself; the names are only moved, each to where its roof is now, so that they are always read well.
   */
  const place = useCallback((next: Camera) => {
    const [ground, glow, names] = ['.cy-ground', '.cy-glow', '.cy-names'].map((one) => scene?.querySelector<HTMLElement>(one));
    if (!scene || !ground || !glow || !names) return;
    const [w, h, sw, sh] = [ground.offsetWidth, ground.offsetHeight, scene.clientWidth, scene.clientHeight];
    const most = nearest(h);
    const zoom = clamp(next.zoom, WHOLE, most);
    const [halfW, halfH] = [sw / (2 * w * zoom), sh / (2 * h * zoom)];
    const [from, to] = reach.current;
    const x = to - from < 2 * halfW ? (from + to) / 2 : clamp(next.x, from + halfW, to - halfW);
    const y = clamp(next.y, halfH, 1 - halfH);
    camera.current = { x, y, zoom };
    const [left, top] = [sw / 2 - x * w * zoom, sh / 2 - y * h * zoom];
    ground.style.transform = glow.style.transform = `translate(${left}px, ${top}px) scale(${zoom})`;
    names.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    names.style.width = `${w * zoom}px`; names.style.height = `${h * zoom}px`;
    setEnds((was) => { const now = { far: zoom <= WHOLE + 0.01, near: zoom >= most - 0.01 }; return was.far === now.far && was.near === now.near ? was : now; });
    drawn.current?.look();
  }, [scene, drawn]);

  const fly = useCallback((to: Camera, lasts = 620) => {
    cancelAnimationFrame(flight.current);
    const from = { ...camera.current };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { place(to); return; }
    let begun = 0;
    const step = (now: number) => {
      begun ||= now;
      const k = Math.min(1, (now - begun) / lasts);
      const soft = 1 - (1 - k) ** 3;
      place({ zoom: from.zoom * (to.zoom / from.zoom) ** soft, x: from.x + (to.x - from.x) * soft, y: from.y + (to.y - from.y) * soft });
      if (k < 1) flight.current = requestAnimationFrame(step);
    };
    flight.current = requestAnimationFrame(step);
  }, [place]);

  const choose = useCallback((key: string | null) => {
    setChosen(key);
    setMoved(true);
    drawn.current?.light(key);
    if (!key || !scene) return;
    const { foot } = PLACES[key as keyof typeof PLACES];
    // Its ground is left where the building that rises from it stands (.cy-rising), over the words.
    const ground = scene.querySelector<HTMLElement>('.cy-ground')!;
    fly({ x: foot[0], y: foot[1] + ((0.5 - FOOT) * scene.clientHeight) / (ground.offsetHeight * TO_A_PLACE), zoom: TO_A_PLACE });
  }, [fly, scene, drawn]);

  // The scene grows to the whole screen, and what is behind it waits.
  useEffect(() => {
    const it = document.getElementById('ciudad');
    if (!it) { onLeave(); return; }
    const waiting: HTMLElement[] = [];
    for (let one: HTMLElement | null = it; one && one !== document.body; one = one.parentElement) for (const beside of one.parentElement?.children ?? []) if (beside instanceof HTMLElement && beside !== one && !beside.inert && !beside.matches('script, style, link')) { beside.inert = true; waiting.push(beside); }
    const before = document.activeElement as HTMLElement | null;
    const scroll = window.scrollY;
    document.documentElement.classList.add('cy-walking');
    it.classList.add('is-walking');
    it.setAttribute('role', 'dialog'); it.setAttribute('aria-modal', 'true'); it.setAttribute('aria-label', words.explore!);
    window.history.pushState({ ...window.history.state, explore: true }, '');
    const back = () => onLeave();
    window.addEventListener('popstate', back);
    setScene(it);
    return () => {
      window.removeEventListener('popstate', back);
      cancelAnimationFrame(flight.current);
      for (const one of waiting) one.inert = false;
      document.documentElement.classList.remove('cy-walking');
      it.classList.remove('is-walking');
      for (const name of ['role', 'aria-modal', 'aria-label']) it.removeAttribute(name);
      it.querySelectorAll<HTMLElement>('.cy-world').forEach((one) => { one.style.transform = one.style.width = one.style.height = ''; });
      it.querySelectorAll('.is-chosen').forEach((one) => one.classList.remove('is-chosen'));
      window.scrollTo(0, scroll);
      before?.focus({ preventScroll: true });
    };
  }, [onLeave, words.explore]);

  /** Out through the same door as the telephone's "back", so that no step is left behind in it. */
  const leave = useCallback(() => window.history.back(), []);

  // The whole city, in as much detail as this screen can show: a telephone has only seen the middle of it.
  useEffect(() => {
    const ground = scene?.querySelector<HTMLElement>('.cy-ground');
    if (!scene || !ground) return;
    const small = !window.matchMedia('(min-width: 700px)').matches;
    if (small) reach.current = PICTURE.phone;
    place(camera.current);
    closer.current?.focus({ preventScroll: true });
    const pictures = document.createElement('picture');
    pictures.className = 'cy-pic is-whole';
    const bring = (width: number) => {
      const image = new Image();
      image.alt = ''; image.decoding = 'async';
      const avif = document.createElement('source');
      avif.type = 'image/avif'; avif.srcset = `/ciudad/granada-ancha-${width}.avif`;
      image.src = `/ciudad/granada-ancha-${width}.webp`;
      pictures.replaceChildren(avif, image);
      void image.decode().then(async () => { pictures.classList.add('is-here'); await drawn.current?.wider(image); reach.current = [0, 1]; }).catch(() => { /* The one that was there stays. */ });
    };
    ground.append(pictures);
    bring(2400);
    const finer = window.setTimeout(() => { const link = (navigator as Navigator & { connection?: { saveData?: boolean; downlink?: number } }).connection; if (!link?.saveData && (link?.downlink ?? 5) > 1.4) { const more = new Image(); more.onload = () => bring(WIDEST); more.src = `/ciudad/granada-ancha-${WIDEST}.avif`; } }, 1800);
    const again = new ResizeObserver(() => place(camera.current));
    again.observe(scene);
    return () => { window.clearTimeout(finer); again.disconnect(); pictures.remove(); };
  }, [scene, place, drawn]);

  // Moving it: one finger, two, a wheel or the keys.
  useEffect(() => {
    if (!scene) return;
    const world = scene.querySelector<HTMLElement>('.cy-ground')!;
    const down = new Map<number, { x: number; y: number }>();
    let [far, speed, last] = [0, { x: 0, y: 0 }, 0];
    const over = (event: Event) => !(event.target as Element).closest('.cy-walk');
    const apart = () => { const [a, b] = [...down.values()]; return a && b ? { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null; };
    const shift = (dx: number, dy: number) => { const { x, y, zoom: z } = camera.current; place({ zoom: z, x: x - dx / (world.offsetWidth * z), y: y - dy / (world.offsetHeight * z) }); };
    /** Nearer or farther, and what is under the fingers stays under them. */
    const nearer = (times: number, at: { x: number; y: number }) => {
      const { x, y, zoom: z } = camera.current;
      const next = clamp(z * times, WHOLE, nearest(world.offsetHeight));
      const [dx, dy] = [(at.x - scene.clientWidth / 2) / world.offsetWidth, (at.y - scene.clientHeight / 2) / world.offsetHeight];
      place({ zoom: next, x: x + dx / z - dx / next, y: y + dy / z - dy / next });
    };
    const press = (event: PointerEvent) => { if (!over(event)) return; cancelAnimationFrame(flight.current); if (!down.size) far = 0; down.set(event.pointerId, { x: event.clientX, y: event.clientY }); speed = { x: 0, y: 0 }; last = event.timeStamp; };
    const move = (event: PointerEvent) => {
      const from = down.get(event.pointerId);
      if (!from) return;
      const two = apart();
      const [dx, dy] = [event.clientX - from.x, event.clientY - from.y];
      down.set(event.pointerId, { x: event.clientX, y: event.clientY });
      far += Math.hypot(dx, dy);
      if (far > DRAG && !scene.hasPointerCapture(event.pointerId)) scene.setPointerCapture(event.pointerId);
      const now = apart();
      if (two && now) { nearer(now.d / Math.max(1, two.d), now); shift(now.x - two.x, now.y - two.y); return; }
      if (far <= 3) return;
      const wait = Math.max(1, event.timeStamp - last); last = event.timeStamp;
      speed = { x: speed.x * 0.5 + (dx / wait) * 0.5, y: speed.y * 0.5 + (dy / wait) * 0.5 };
      shift(dx, dy);
    };
    const lift = (event: PointerEvent) => {
      if (!down.delete(event.pointerId) || down.size) return;
      if (far > DRAG) setMoved(true);
      if (event.timeStamp - last > 60 || Math.hypot(speed.x, speed.y) < 0.12 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      // It goes on a little by itself, as anything that was pushed.
      let before = performance.now();
      const glide = (now: number) => { const wait = Math.min(40, now - before); before = now; shift(speed.x * wait, speed.y * wait); const rub = 0.94 ** (wait / 16); speed = { x: speed.x * rub, y: speed.y * rub }; if (Math.hypot(speed.x, speed.y) > 0.02) flight.current = requestAnimationFrame(glide); };
      flight.current = requestAnimationFrame(glide);
    };
    const wheel = (event: WheelEvent) => { if (!over(event)) return; event.preventDefault(); cancelAnimationFrame(flight.current); nearer(Math.exp(-event.deltaY * 0.0016), { x: event.clientX, y: event.clientY }); };
    const touch = (event: MouseEvent) => {
      const tag = (event.target as Element).closest('.cy-tag');
      if (!tag || !tag.closest('.cy-world')) return;
      // Here a name is not a way out: it shows the place, and after a drag it does nothing.
      event.preventDefault(); event.stopPropagation();
      if (far <= DRAG) choose(tag.closest<HTMLElement>('li')!.dataset.house!);
    };
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); leave(); return; }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const by = 70;
      const ways: Record<string, () => void> = { ArrowLeft: () => shift(by, 0), ArrowRight: () => shift(-by, 0), ArrowUp: () => shift(0, by), ArrowDown: () => shift(0, -by), '+': () => nearer(1.3, { x: scene.clientWidth / 2, y: scene.clientHeight / 2 }), '-': () => nearer(1 / 1.3, { x: scene.clientWidth / 2, y: scene.clientHeight / 2 }) };
      if ((event.target as Element).closest('.cy-row') && event.key.startsWith('Arrow')) return;
      if (ways[event.key]) { event.preventDefault(); ways[event.key]!(); }
    };
    // With a mouse, a browser begins to carry a picture or a link away as if it were a file, and the walk would stop there.
    const carry = (event: Event) => event.preventDefault();
    scene.addEventListener('dragstart', carry);
    scene.addEventListener('pointerdown', press); scene.addEventListener('pointermove', move); scene.addEventListener('pointerup', lift); scene.addEventListener('pointercancel', lift);
    scene.addEventListener('wheel', wheel, { passive: false }); scene.addEventListener('click', touch, true); document.addEventListener('keydown', keys);
    return () => {
      scene.removeEventListener('dragstart', carry);
      scene.removeEventListener('pointerdown', press); scene.removeEventListener('pointermove', move); scene.removeEventListener('pointerup', lift); scene.removeEventListener('pointercancel', lift);
      scene.removeEventListener('wheel', wheel); scene.removeEventListener('click', touch, true); document.removeEventListener('keydown', keys);
    };
  }, [scene, place, choose, leave]);

  // Its name and its light in the city say which one it is.
  useEffect(() => {
    scene?.querySelectorAll('[data-house]').forEach((one) => one.classList.toggle('is-chosen', (one as HTMLElement).dataset.house === chosen));
    scene?.classList.toggle('has-chosen', chosen !== null);
    // Only the row goes to it: asked to come into view, the last ones of the row took the whole city to one side with them.
    const row = sheet.current?.querySelector('.cy-row');
    const one = row?.querySelector('[aria-pressed="true"]')?.getBoundingClientRect();
    if (row && one) { const box = row.getBoundingClientRect(); row.scrollBy({ left: one.left + one.width / 2 - box.left - box.width / 2, behavior: 'smooth' }); }
    return () => { scene?.classList.remove('has-chosen'); };
  }, [chosen, scene]);

  const it = places.find(({ key }) => key === chosen);
  const middle = () => ({ ...camera.current });
  if (!scene) return null;
  return createPortal(
    <div className="cy-walk" ref={sheet}>
      <div className="cy-walk-top">
        <button ref={closer} type="button" className="cy-round" onClick={leave} aria-label={words['explore.close']}><Icon name="arrow" /></button>
        {moved ? null : <p>{words['explore.hint']}</p>}
      </div>
      <div className="cy-walk-hand">
        <button type="button" className="cy-round" onClick={() => { const now = middle(); fly({ ...now, zoom: now.zoom * 1.45 }, 320); }} disabled={ends.near} aria-label={words['explore.near']}><Icon name="plus" /></button>
        <button type="button" className="cy-round" onClick={() => { const now = middle(); fly({ ...now, zoom: now.zoom / 1.45 }, 320); }} disabled={ends.far} aria-label={words['explore.far']}><Icon name="minus" /></button>
        <button type="button" className="cy-round" onClick={() => { setChosen(null); fly({ x: 0.5, y: 0.55, zoom: WHOLE }); }} aria-label={words['explore.all']}><Icon name="whole" /></button>
      </div>
      {it ? <Rising key={it.key} house={it.key as keyof typeof MINIATURE} /> : null}
      <div className="cy-walk-foot">
        {it ? (
          <section className="cy-card" aria-live="polite" aria-labelledby="cy-card-h">
            <div className="cy-card-top">
              <div><h2 id="cy-card-h">{it.name}</h2><p>{it.what}</p></div>
              <button type="button" className="cy-round" onClick={() => choose(null)} aria-label={words['explore.leave']}><Icon name="close" /></button>
            </div>
            {it.ways.length ? <ul>{it.ways.map(({ label, href }) => <li key={href}><Link href={href} prefetch={false}>{label}</Link></li>)}</ul> : null}
            <Link className="btn btn-gold" href={it.href} prefetch={false}>{it.open}</Link>
          </section>
        ) : null}
        <div className="cy-row" role="group" aria-label={words.places}>
          {places.map(({ key, name }) => <button key={key} type="button" aria-pressed={key === chosen} onClick={() => choose(key)}>{name}</button>)}
        </div>
      </div>
    </div>,
    scene,
  );
}

/** A place rises from its own ground: what it stands on, its walls, and the roof that comes down on them. Then it is whole, in the picture with which its page opens. */
function Rising({ house }: { house: keyof typeof MINIATURE }) {
  const [up, setUp] = useState(false);
  const building = useRef<HTMLDivElement>(null);
  useEffect(() => { const one = requestAnimationFrame(() => requestAnimationFrame(() => setUp(true))); return () => cancelAnimationFrame(one); }, []);
  // As large as the room over its card lets it be: a card with three doors is tall, and it covered half of the market.
  useLayoutEffect(() => {
    const walk = building.current?.parentElement;
    const foot = walk?.querySelector('.cy-walk-foot');
    if (!walk || !foot) return;
    const all = walk.getBoundingClientRect();
    building.current!.style.setProperty('--room', String((foot.getBoundingClientRect().top - all.top) / all.height));
  }, [house]);
  return (
    <div ref={building} className={up ? 'cy-rising is-up' : 'cy-rising'} aria-hidden="true" style={{ '--tall': MINIATURE[house] / MINIATURE_WIDTH } as CSSProperties}>
      {PARTS.map((part) => (
        <picture key={part} data-part={part}>
          <source type="image/avif" srcSet={`/ciudad/lugar-${house}${part}.avif`} />
          {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized, served from /public */}
          <img src={`/ciudad/lugar-${house}${part}.webp`} width={MINIATURE_WIDTH} height={MINIATURE[house]} alt="" decoding="async" />
        </picture>
      ))}
    </div>
  );
}
