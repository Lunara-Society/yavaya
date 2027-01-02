import { told } from './told';

/** What is left free around a name, and how long the city takes to turn, in milliseconds. */
const [FREE, LASTS] = [9, 460] as const;
const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

let [house, now, frame] = [null as string | null, 0, 0];

const scene = () => document.getElementById('ciudad');
const walking = () => scene()?.classList.contains('is-walking') ?? true;
/**
 * How far down the city has to go for the name that was found, and the ground under it, to be in the part of the city that is
 * seen: between the header and the box. Not at all when they are there already; and never so far that the picture ends before the
 * eye does. As the page goes back up that part grows, this grows smaller with it, and at the top the city is where it always was.
 */
function wanted(): number {
  const [city, sheet, head] = [scene(), document.querySelector('.cy-sheet'), document.querySelector('.pz-top')].map((one) => one?.getBoundingClientRect());
  const ground = scene()?.querySelector('.cy-ground')?.getBoundingClientRect();
  const [name, foot] = ['.cy-tag', '.cy-foot'].map((one) => scene()?.querySelector(`li[data-house="${house}"] ${one}`)?.getBoundingClientRect());
  // On a wide screen the box stands over the city, and nothing is hidden by it that matters.
  if (!house || !city || !sheet || !ground || !name?.height || !foot || sheet.top < city.top + city.height * 0.45) return 0;
  const [top, bottom] = [Math.max(city.top, head?.bottom ?? 0), Math.min(city.bottom, sheet.top)];
  const [least, most] = [top + FREE - (name.top - now), bottom - FREE - (foot.bottom - now)];
  return within(least > most ? least : within(0, least, most), bottom - (ground.bottom - now), top - (ground.top - now));
}
function put(next: number): void {
  now = Math.abs(next) < 0.5 ? 0 : next;
  for (const one of scene()?.querySelectorAll<HTMLElement>('.cy-world') ?? []) one.style.transform = now ? `translateY(${now.toFixed(1)}px)` : '';
  // In so small a strip the two round buttons stand where the name is (portada.css).
  scene()?.classList.toggle('is-turned', now !== 0);
  told.moved?.();
}
const follow = () => { if (!frame && !walking()) put(wanted()); };

/**
 * With the keyboard up there is only a strip of the city over the box, and it showed roofs whatever was asked. Now the city turns
 * to what was found, before the light is there (alive.ts): its name and its ground come into the strip. And a name that would be
 * cut by the side of the screen moves in, with its thread of light pointing to where it is. Null: the city goes back to its place.
 */
export function turnTo(next: string | null): Promise<void> {
  const city = scene();
  cancelAnimationFrame(frame); frame = 0;
  // The walk through the city moves the same three layers, and leaves them where they were.
  if (!city || walking()) { house = null; now = 0; city?.classList.remove('is-turned'); return Promise.resolve(); }
  if (!city.querySelector<HTMLElement>('.cy-world')?.style.transform) now = 0;
  house = next;
  for (const tag of city.querySelectorAll<HTMLElement>('.cy-tag')) tag.style.removeProperty('--cy-lean');
  const [names, one] = [city.querySelector('.cy-names')!, next ? city.querySelector<HTMLElement>(`li[data-house="${next}"]`) : null];
  const tag = one?.querySelector<HTMLElement>('.cy-tag');
  if (one && tag) {
    const [it, all, { left, width }] = [tag.getBoundingClientRect(), city.getBoundingClientRect(), names.getBoundingClientRect()];
    const out = Math.max(0, it.right + FREE - all.right) - Math.max(0, all.left + FREE - it.left);
    // How much of the name is at the left of its thread (portada.css), in parts of the name: with "Desktop site" on it is drawn larger.
    if (out) tag.style.setProperty('--cy-lean', `${((left + width * Number(one.style.getPropertyValue('--lx')) - it.left + out) / it.width) * 100}%`);
  }
  const [from, to] = [now, wanted()];
  for (const one of ['scroll', 'resize'] as const) { window.removeEventListener(one, follow); if (next) window.addEventListener(one, follow, { passive: true }); }
  if (Math.abs(to - from) < 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { put(to); return Promise.resolve(); }
  return new Promise((done) => {
    let begun = 0;
    const step = (time: number) => {
      begun ||= time;
      const k = Math.min(1, (time - begun) / LASTS);
      // Where it goes may change on the way, if the page is still moving.
      put(from + (wanted() - from) * (1 - (1 - k) ** 3));
      if (k < 1 && !walking()) { frame = requestAnimationFrame(step); return; }
      frame = 0; done();
    };
    frame = requestAnimationFrame(step);
  });
}
