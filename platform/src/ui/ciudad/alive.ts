import type { RefObject } from 'react';
import { City, Hours, type View } from './engine';
import type { Drawn } from './life';
import { PICTURE, WINDOWS } from './places';

/** Times a second: as many as the eye asks of water and mist, and fewer on a telephone with little memory. */
const [FULL, LIGHT] = [30, 16] as const;
/** So many slow frames one after the other and less is drawn. */
const SLOW = 24;
const load = (src: string): Promise<HTMLImageElement> => new Promise((done, failed) => { const image = new Image(); image.decoding = 'async'; image.onload = () => done(image); image.onerror = failed; image.src = src; });

/**
 * Draws the city as it moves (engine.ts) over its still picture, while somebody is looking: not with the page hidden, not with
 * the city out of sight, not while somebody writes in the box. A telephone that cannot keep up draws less, and if it still
 * cannot, the city stays still: a picture never stutters. Returns what ends it.
 */
export function alive(paper: HTMLCanvasElement, drawn: RefObject<Drawn>, able: () => void): () => void {
  const scene = paper.parentElement;
  const ground = scene?.querySelector<HTMLElement>('.cy-ground');
  const shown = scene?.querySelector<HTMLImageElement>('.cy-pic img');
  if (!scene || !ground || !shown) return () => {};
  let [city, hours, over, frame, seen, size] = [null as City | null, null as Hours | null, false, 0, true, 2];
  let [fps, last, clock, slow, step] = [(navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4, 0, 0, 0, 0];
  fps = fps <= 2 ? LIGHT : FULL;
  if (fps === LIGHT) size = 1.25;
  const aim: [number, number] = [0, 0];

  const view = (): View => {
    const [a, b] = [scene.getBoundingClientRect(), ground.getBoundingClientRect()];
    return { x: (a.left - b.left) / b.width, y: (a.top - b.top) / b.height, w: a.width / b.width, h: a.height / b.height };
  };
  const fit = () => { const scale = Math.min(window.devicePixelRatio || 1, size); city?.size(scene.clientWidth * scale, scene.clientHeight * scale); };
  const paint = () => { if (!city || !hours) return; const here = view(); const { lights, wind } = hours.at(clock, here); city.wind += (wind - city.wind) * 0.06; city.draw(clock, here, lights); };
  const turn = (now: number) => {
    frame = requestAnimationFrame(turn);
    const walking = scene.classList.contains('is-walking');
    const wait = now - last;
    if (wait < 1000 / (walking ? 60 : fps) - 3) return;
    slow = last && wait > 1000 / fps + 26 && wait < 400 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > SLOW) { slow = 0; step += 1; if (step === 1) { size = 1; fit(); } else if (step === 2) fps = LIGHT; else { stop(); paper.classList.remove('is-on'); return; } }
    last = now;
    clock += Math.min(0.1, wait / 1000);
    if (city) { city.lean[0] += (aim[0] - city.lean[0]) * 0.07; city.lean[1] += (aim[1] - city.lean[1]) * 0.07; }
    paint();
  };
  const writing = () => document.activeElement instanceof HTMLInputElement;
  const go = () => { if (!frame && !over && city && seen && !document.hidden && !writing()) { last = 0; frame = requestAnimationFrame(turn); } };
  const stop = () => { cancelAnimationFrame(frame); frame = 0; };
  const again = () => (document.hidden || !seen || writing() ? stop() : go());

  const lean = (event: PointerEvent) => { if (event.pointerType === 'mouse') { aim[0] = (event.clientX / window.innerWidth - 0.5) * 0.0052; aim[1] = (event.clientY / window.innerHeight - 0.5) * 0.0026; } };
  let level: readonly [number, number] | null = null;
  // In the hand: how it was being held is straight ahead, and it is followed slowly.
  const tilt = ({ beta, gamma }: DeviceOrientationEvent) => {
    if (beta === null || gamma === null) return;
    level = level ? [level[0] + (gamma - level[0]) * 0.01, level[1] + (beta - level[1]) * 0.01] : [gamma, beta];
    const within = (value: number) => Math.max(-1, Math.min(1, value / 16));
    aim[0] = within(gamma - level[0]) * 0.0042; aim[1] = within(beta - level[1]) * 0.0022;
  };
  const watch = new IntersectionObserver(([one]) => { seen = one?.isIntersecting ?? true; again(); }, { threshold: 0.08 });
  const measure = new ResizeObserver(() => { fit(); paint(); });
  const typing = () => window.setTimeout(again, 0);

  void (async () => {
    const wide = window.matchMedia('(min-width: 700px)').matches;
    const [facts] = await Promise.all([load(`/ciudad/datos${wide ? '-ancha' : ''}.webp`), shown.decode().catch(() => {})]);
    if (over) return;
    city = City.on(paper, { picture: shown, facts, span: wide ? [0, 1] : PICTURE.phone });
    if (!city) return;
    hours = new Hours(WINDOWS);
    fit(); paint();
    paper.classList.add('is-on');
    able();
    drawn.current = {
      look: () => { if (!frame) paint(); },
      wider: async (picture) => { const whole = await load('/ciudad/datos-ancha.webp'); if (!over && city && picture.naturalWidth <= city.widest) { city.show({ picture, facts: whole, span: [0, 1] }); if (!frame) paint(); } },
    };
    watch.observe(scene); measure.observe(scene);
    document.addEventListener('visibilitychange', again);
    document.addEventListener('focusin', typing); document.addEventListener('focusout', typing);
    scene.addEventListener('pointermove', lean);
    if (fps === FULL) window.addEventListener('deviceorientation', tilt);
    go();
  })().catch(() => { /* Without the small picture the city stays still. */ });

  return () => {
    over = true; stop(); watch.disconnect(); measure.disconnect();
    document.removeEventListener('visibilitychange', again);
    document.removeEventListener('focusin', typing); document.removeEventListener('focusout', typing);
    scene.removeEventListener('pointermove', lean);
    window.removeEventListener('deviceorientation', tilt);
    paper.classList.remove('is-on');
    drawn.current = { look: () => {}, wider: () => {} };
    city?.end();
  };
}
