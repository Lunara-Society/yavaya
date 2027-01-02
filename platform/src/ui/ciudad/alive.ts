import type { RefObject } from 'react';
import { ears } from './ears';
import { feel } from './felt';
import { City, groundAt, pointAt, see, STILL, type Lamp, type Thing, type View } from './engine';
import { clockIn, hourIn, lifeAt } from './hour';
import type { Drawn } from './life';
import { CAMERA, PICTURE, PLACES } from './places';
import { lightAt, skyAt } from './sky';
import { told } from './told';
import { streetAt, Traffic, wayTo, type Step, type Street } from './traffic';

/** Times a second: what water, mist and people ask for, what a wave or a hand asks for, and the most of a telephone with little memory. */
const [CALM, LIVELY, LIGHT] = [30, 60, 20] as const;
/** So many slow frames one after the other and less is drawn: first in fewer points, and then fewer times. */
const SLOW = 24;
const SHARE = [1, 0.62, 0.5] as const;
/**
 * The most points that the city is drawn in: with little memory, on a telephone and on a computer. With "Desktop site" on, the page
 * of a telephone is as large as a computer's, and at two points for each of its own the chip had three million to fill, for a glass
 * that shows one.
 */
const POINTS = { little: 0.6e6, touch: 1.5e6, mouse: 3e6 } as const;
/** The light that goes to what the box found: metres a second, the least and the most that it takes, how long it stays and takes to go, and how much of the city's own light is held back meanwhile. */
const RUN = { speed: 430, least: 0.5, most: 1.3, stays: 1.5, goes: 1, dark: 0.55 } as const;
/** The light under a finger: how high over the street, how far it reaches and how strong it is. Farther away it is larger, or nobody would see it there. */
const HAND = { high: 26, reach: 78, power: 4.2, at: 550 } as const;
const TURN = Math.PI / 180;
const [GOLD, WHITE, MINT] = [[1, 0.72, 0.34], [1, 0.9, 0.7], [0.18, 0.96, 0.8]] as const;
/**
 * Where the moon is put in the picture, on a tall screen and on a wide one: it comes up at the left, which is the east, goes over the
 * volcano, and sets behind it. The real sky does not fit, what is seen of it here is ten degrees high; but if the moon is up in Granada
 * it is up here, and if it is not, it is not. `top`: how far down from the header it is when it is highest, of the height of the city.
 */
const MOON = { tall: { middle: 0.625, aside: 0.105, top: 0.072 }, wide: { middle: 0.395, aside: 0.07, top: 0.05 }, horizon: 0.245, half: 0.0185 } as const;
/** How tall the shade under the header is, in points of the screen (portada.css has the same one for the still picture), and how much of its own light the city keeps in the emptiest hour. */
const [HEAD, LATE] = [132, 0.22] as const;
/** From where the wave comes that wakes the city up: the door of the cathedral. Once for each time that the page is opened. */
const WAKES = [8, -4] as const;
let awoken = false;

const image = (src: string): Promise<HTMLImageElement> => new Promise((done, failed) => { const one = new Image(); one.decoding = 'async'; one.onload = () => done(one); one.onerror = failed; one.src = src; });
/** In the lighter of its two kinds of file, for whoever has it. */
const load = (name: string): Promise<HTMLImageElement> => image(`/ciudad/${name}.avif`).catch(() => image(`/ciudad/${name}.webp`));
const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));
const soft = (from: number, to: number, value: number): number => { const k = within((value - from) / (to - from), 0, 1); return k * k * (3 - 2 * k); };
/** How far the front of a wave has gone at so many metres: what engine.ts counts it in. */
const gone = (metres: number): number => Math.log(1 + metres / 55);

/**
 * Draws the city as it lives (engine.ts, traffic.ts) over its still picture, while somebody is looking: not with the page hidden,
 * not with the city out of sight, not while somebody writes in the box. A telephone that cannot keep up draws less, and if it
 * still cannot, the city stays still: a picture never stutters.
 *
 * It answers whoever touches it: a light falls on the houses under the finger, and from where the city is touched a wave runs over
 * the real streets and shows them in lines; and if it is a street that is touched, it lights up from end to end, with its name.
 * Whoever wants to hear it (ears.ts) is told of each. Returns what ends it.
 */
export function alive(paper: HTMLCanvasElement, drawn: RefObject<Drawn>, able: () => void): () => void {
  const scene = paper.parentElement;
  const ground = scene?.querySelector<HTMLElement>('.cy-ground');
  const shown = scene?.querySelector<HTMLImageElement>('.cy-pic img');
  if (!scene || !ground || !shown) return () => {};
  /** What was left of it when somebody stopped the movement goes once the city is moving again at the same hour. */
  const clear = () => scene.querySelectorAll('.is-still').forEach((one) => one.remove());
  const light = ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4) <= 2;
  const wide = window.matchMedia('(min-width: 700px)').matches;
  const traffic = new Traffic(light ? 44 : wide ? 170 : 130, light ? 24 : wide ? 130 : 96);
  const most = light ? POINTS.little : window.matchMedia('(pointer: coarse)').matches ? POINTS.touch : POINTS.mouse;
  let [city, over, frame, seen, few] = [null as City | null, false, 0, true, light];
  let [last, clock, slow, step] = [0, 0, 0, 0];
  const walking = () => scene.classList.contains('is-walking');

  const view = (): View => {
    const [a, b] = [scene.getBoundingClientRect(), ground.getBoundingClientRect()];
    return { x: (a.left - b.left) / b.width, y: (a.top - b.top) / b.height, w: a.width / b.width, h: a.height / b.height };
  };
  const fit = () => {
    const [w, h] = [scene.clientWidth, scene.clientHeight];
    const scale = Math.min(window.devicePixelRatio || 1, light ? 1.25 : 2, Math.sqrt(most / (w * h || 1))) * (SHARE[step] ?? SHARE[2]);
    city?.size(w * scale, h * scale);
  };
  /** The ground of the city that is seen at a point of the screen. */
  const under = (x: number, y: number): readonly [number, number] | null => {
    const [here, { left, top, width, height }] = [view(), scene.getBoundingClientRect()];
    return groundAt(here.x + ((x - left) / width) * here.w, here.y + ((y - top) / height) * here.h, city?.cam, city?.still);
  };

  // ── The real hour of Granada (hour.ts, sky.ts): how many go about, which windows are lit, the moon, and the first and the last light. ──
  const says = scene.querySelector<HTMLElement>('.cy-hour');
  let [read, hour, last_] = [-9, -1, 0];
  /** What is seen of the picture while nobody walks through it: the moon has its place by that, and keeps it. */
  let rests = view();
  /** When the day was here, by the clock of the city, or never; and for which part of the picture it was asked for. */
  let [came, asked] = [null as number | null, null as string | null];
  const dawn = async () => {
    const part = city?.part;
    if (part === undefined || asked === part) return;
    asked = part; came = null;
    const two = await Promise.all(['dia', 'soles'].map((name) => load(`${name}${part}`))).catch(() => null);
    if (!two) clear();
    if (over || !city || !two || city.part !== part) return;
    city.sunshine(two[0]!, two[1]!); came = awoken ? clock : -9; read = -9;
    window.setTimeout(clear, 1600);
    if (!frame) paint();
  };
  const strike = () => {
    const now = Date.now();
    // Once a second; and at once when the telephone had been asleep and it is another hour.
    if (!city || (clock - read < 1 && Math.abs(now - last_) < 20_000)) return;
    const slept = Math.abs(now - last_) > 90_000;
    read = clock; last_ = now;
    if (!walking()) rests = view();
    city.head = walking() ? 0 : HEAD / scene.clientHeight;
    const next = hourIn(now);
    // At the hour the bell rings (sound.ts), and from the cathedral a light goes over the streets for whoever does not hear it.
    if (awoken && !slept && hour >= 0 && Math.floor(next) !== Math.floor(hour)) send(WAKES[0], WAKES[1], 0.7, 3);
    hour = next;
    traffic.life = lifeAt(hour);
    const { sun, moon } = skyAt(now);
    const { suns, light: colours, bright, lamps } = lightAt(sun);
    // The day is fetched when there is one: whoever comes at night does not pay for it.
    if (suns[3] > 0 || sun.high > -15) void dawn();
    const shown = came === null ? 0 : soft(0, 1.4, clock - came);
    [traffic.lamps, traffic.bright] = [1 + (lamps - 1) * shown, bright * shown];
    scene.classList.toggle('is-day', shown > 0.5 && bright > 0.35);
    const [east, up] = [Math.cos(moon.high * TURN) * Math.sin(moon.towards * TURN), Math.max(0, Math.sin(moon.high * TURN))];
    const put = scene.clientWidth > scene.clientHeight ? MOON.wide : MOON.tall;
    const top = rests.y + rests.h * put.top;
    city.sky = {
      moon: [put.middle - put.aside * east, MOON.horizon - (MOON.horizon - top) * (1 - (1 - up) ** 2.6), MOON.half, soft(-1, 4, moon.high) * soft(0.004, 0.03, moon.lit) * soft(0, 3, clock)],
      side: moon.side,
suns: [suns[0], suns[1], suns[2], suns[3] * shown], light: colours,
    };
    if (!says) return;
    const { hour: at, full, grows, wanes } = says.dataset;
    const words = [at!.replace('{time}', clockIn(now, document.documentElement.lang)), moon.high < 0 || moon.lit < 0.02 ? '' : moon.lit > 0.97 ? full! : moon.grows ? grows! : wanes!];
    if (says.textContent === words.join('')) return;
    says.replaceChildren(...words.filter(Boolean).map((word) => { const one = document.createElement('span'); one.textContent = word; return one; }));
    says.classList.add('is-read');
  };

  // ── The camera: a small aircraft that holds its place, leans with whoever looks, and in the walk goes where they take it. ──
  const aim: [number, number] = [0, 0];
  const goal = (here: View): [number, number, number, number] => {
    const near = within(here.w * 2, 0.3, 1);
    const held = [(7 * Math.sin(clock * 0.105) + aim[0]) * near, (2.4 * Math.sin(clock * 0.16 + 1) + aim[1]) * near, (9 + 9 * Math.sin(clock * 0.075 - 1.5)) * near] as const;
    // As the page goes up, it rises over the roofs.
    if (!walking()) return [held[0], held[1] + within(-scene.getBoundingClientRect().top / scene.clientHeight, 0, 1) * 14, held[2], STILL];
    // In the walk the near houses pass before the far ones, and what is in the middle stays under the finger.
    const [x, y] = [here.x + here.w / 2, here.y + here.h / 2];
    const row = y * CAMERA.slope - CAMERA.rise;
    const far = row > 0.02 ? within(CAMERA.height / row, 380, 1500) : 1500;
    return [held[0] * 0.4 + (x - 0.55) * 74, held[1] * 0.4 - (y - 0.55) * 26, held[2] * 0.4 + (1 / here.h - 1) * 14, 1 / far];
  };
  const fly = (here: View, seconds: number) => {
    if (!city) return;
    const k = 1 - Math.exp(-seconds * (walking() ? 7 : 2.6));
    const [x, y, z, still] = goal(here);
    city.cam = [city.cam[0] + (x - city.cam[0]) * k, city.cam[1] + (y - city.cam[1]) * k, city.cam[2] + (z - city.cam[2]) * k];
    city.still += (still - city.still) * k;
  };

  // ── What stands over the city moves with its own roof, when the city moves enough for it to be seen. ──
  const names = scene.querySelector<HTMLElement>('.cy-names')!;
  const signs = Object.entries(PLACES).map(([key, { foot, far }]) => ({ key, foot, at: pointAt(foot[0], foot[1], far), parts: [...scene.querySelectorAll<HTMLElement | SVGElement>(`[data-house="${key}"]`)], put: '' }));
  const hang = () => {
    const [moves, w, h] = [walking(), names.offsetWidth, names.offsetHeight];
    for (const sign of signs) {
      const { x, y } = city && moves ? see(sign.at, city.cam, city.still) : { x: sign.foot[0], y: sign.foot[1] };
      const [dx, dy] = [x - sign.foot[0], y - sign.foot[1]];
      const put = Math.hypot(dx * w, dy * h) < 0.6 ? '' : `${Math.round(dx * w * 2) / 2},${Math.round(dy * h * 2) / 2}`;
      if (put === sign.put) continue;
      sign.put = put;
      for (const part of sign.parts) {
        const [a, b] = part instanceof SVGElement ? [dx * 1000, (dy * 1000) / PICTURE.ratio] : part.tagName === 'I' ? [dx * ground.offsetWidth, dy * ground.offsetHeight] : [dx * w, dy * h];
        part.style.transform = put && `translate(${a.toFixed(1)}px, ${b.toFixed(1)}px)`;
      }
    }
  };

  // ── A wave at a time, and two lights: the one of the hand and the one of what was chosen. ──
  let wave: { x: number; y: number; power: number; /** How far its front goes before it is gone. */ to: number; began: number; wakes: boolean } | null = null;
  const send = (x: number, y: number, power = 0.9, to = 3.5, wakes = false) => { if (wave?.wakes) awoken = true; wave = { x, y, power, to, began: clock, wakes }; go(); };
  const front = () => (wave ? (clock - wave.began) * (wave.wakes ? 0.86 : 1.05) : 0);
  const hand = { x: 0, y: 0, down: false, until: 0, want: 0, power: 0, on: false };
  const chosen = { at: null as readonly [number, number] | null, until: Infinity, power: 0 };
  const lamp = (x: number, y: number, power: number, colour: Lamp['colour'], large = 1): Lamp => { const far = Math.hypot(x - CAMERA.at[0], y - CAMERA.at[1]); const k = within(far / HAND.at, 0.8, 2.6) * large; return { at: [x, y, HAND.high * k], power, reach: HAND.reach * k, colour }; };
  const shine = (seconds: number) => {
    if (!city) return;
    const k = 1 - Math.exp(-seconds * 9);
    hand.want = hand.down ? 1 : clock < hand.until ? 0.62 : 0;
    hand.power += (hand.want - hand.power) * (hand.want > hand.power ? k : 1 - Math.exp(-seconds * 2.4));
    chosen.power += ((chosen.at && clock < chosen.until ? 1 : 0) - chosen.power) * (1 - Math.exp(-seconds * (clock < chosen.until ? 4 : 1.2)));
    const lamps: Lamp[] = [];
    if (hand.on && hand.power > 0.01) lamps.push(lamp(hand.x, hand.y, hand.power * HAND.power, GOLD));
    const now = wave ? Math.exp(-(clock - wave.began) * 2.2) : 0;
    if (wave && now > 0.02) lamps.push(lamp(wave.x, wave.y, now * 2.4 * wave.power, WHITE, 1.3));
    else if (chosen.at && chosen.power > 0.01) lamps.push(lamp(chosen.at[0], chosen.at[1], chosen.power * 2.6, GOLD, 0.8));
    city.lamps = lamps;
    const at = front();
    if (wave && at > wave.to) { if (wave.wakes) awoken = true; wave = null; }
    city.wave = wave ? { x: wave.x, y: wave.y, front: at, power: wave.power * soft(wave.to, wave.to - 1.5, at) * soft(0, 0.12, at) } : { x: 0, y: 0, front: 0, power: 0 };
    city.rich = lamps.length > 0 || wave !== null;
    // The day comes with the wave that wakes the city: before it has passed it is still night there.
    city.woke = awoken ? 99 : wave?.wakes ? at : 0;
    const held = ways.some(({ began, lasts }) => clock - began < lasts) ? RUN.dark : (1 - traffic.life.cars) * LATE;
    city.dark += (held - city.dark) * (1 - Math.exp(-seconds * (held ? 7 : 3.4)));
  };
  // ── The street that was touched: from there its light runs to both ends, and its name stands over the finger. ──
  let street: { it: Street; began: number } | null = null;
  let board: HTMLElement | null = null;
  const glow = (): Thing[] => {
    if (!street) return [];
    const since = clock - street.began;
    const left = soft(2.9, 2.1, since);
    if (left <= 0) { street = null; return []; }
    return street.it.pieces.flatMap(({ at, along, away }): Thing[] => { const k = left * soft(0, 70, since * 330 - away); return k > 0.01 ? [{ at, along, wide: 7.5, tall: 1, under: 0.5, cell: null, kind: 'line', tone: [k, k * 0.68, k * 0.26, 0] }] : []; });
  };
  const tell = (it: Street, x: number, y: number) => {
    street = { it, began: clock };
    board?.remove();
    const sign = document.createElement('p');
    sign.className = 'cy-street'; sign.setAttribute('aria-hidden', 'true'); sign.textContent = it.name;
    sign.style.left = `${x}px`; sign.style.top = `${y}px`;
    sign.addEventListener('animationend', () => sign.remove());
    scene.append(sign);
    // Whole on the screen, also at its edges.
    const over = Math.max(0, sign.offsetWidth / 2 + 10 - x) - Math.max(0, x + sign.offsetWidth / 2 + 10 - scene.clientWidth);
    sign.style.setProperty('--aside', `${over}px`);
    board = sign;
  };

  // ── What the box found: a light leaves the box, runs over the real streets to each place that has something, and lights it. ──
  let ways: { steps: readonly Step[]; whole: number; lasts: number; began: number; there: () => void }[] = [];
  /** Until when it moves although somebody is writing: as long as the city takes to answer. */
  let shows = 0;
  // The last number of its colour is how much of it is seen through the houses: a street that crosses in front is behind their roofs.
  const run = (): Thing[] => ways.flatMap(({ steps, whole, lasts, began }, i): Thing[] => {
    const since = clock - began;
    const head = soft(-0.12, 1, since / lasts) * whole;
    const left = soft(lasts + RUN.stays + RUN.goes, lasts + RUN.stays, since);
    if (since > lasts) { ways[i]!.there(); ways[i]!.there = () => {}; }
    const lit = steps.flatMap(({ at, along, gone: from }): Thing[] => {
      const k = left * soft(0, 26, head - from);
      // White at its front, and behind it the colour that no street has at night; once it is there, all of it is gold.
      const hot = Math.exp(-Math.abs(head - from) / 42) * (since < lasts ? 1 : Math.exp(-(since - lasts) * 3));
      const [r, g, b] = MINT.map((one, j) => k * (one + (GOLD[j]! - one) * soft(0, 0.5, since - lasts) + hot * 0.9)) as [number, number, number];
      return k > 0.01 ? [{ at, along, wide: 7 + hot * 5, tall: 1, under: 0.5, cell: null, kind: 'line', tone: [r, g, b, 0.45] }] : [];
    });
    const front = since < lasts ? steps.find(({ gone: from }) => from >= head) : undefined;
    return front ? [...lit, { at: [front.at[0], front.at[1], 3], wide: 30, tall: 30, under: 0.5, cell: null, tone: [1.1, 1.5, 1.35, 0] }] : lit;
  });
  const arrive = (key?: string) => { for (const sign of signs) for (const part of sign.parts) part.classList.toggle('is-here', sign.key === key); };
  const find = (houses: readonly string[]) => {
    ways = []; arrive();
    if (!houses.length) { chosen.at = null; if (!frame) paint(); return; }
    const sheet = document.querySelector('.cy-sheet')?.getBoundingClientRect();
    const box = scene.getBoundingClientRect();
    if (!city || over || walking() || !sheet) return;
    // It comes out from behind the box: under the city on a telephone, and at its left on a wide screen.
    const from = sheet.top > box.top + box.height * 0.45 ? under(sheet.left + sheet.width / 2, sheet.top + box.height * 0.1) : under(sheet.right - 20, within(sheet.bottom - 40, box.top + box.height * 0.62, box.bottom - 12));
    shows = performance.now() + 4600;
    houses.forEach((key, i) => {
      const { foot, far } = PLACES[key as keyof typeof PLACES];
      const [x, y] = pointAt(foot[0], foot[1], far);
      const steps = from ? wayTo(from, [x, y]) : [];
      const whole = steps.at(-1)?.gone ?? 0;
      // One wave at a time, and it is the first place's: the others are lit by their own lights and names.
      const there = i ? () => {} : () => { arrive(key); chosen.at = [x, y]; chosen.until = clock + 5; send(x, y, 0.9, 2.9); ears.hear?.('place', foot[0]); feel('place'); };
      ways.push({ steps, whole, lasts: whole ? within(whole / RUN.speed, RUN.least, RUN.most) : 0, began: clock, there });
    });
    go();
  };

  /** The city wakes where the wave has passed: before it, the streets are as empty as in the picture. */
  const awake = () => { if (awoken) return undefined; const at = front(); return wave?.wakes ? (x: number, y: number) => soft(0, 0.35, at - gone(Math.hypot(x - WAKES[0], y - WAKES[1]))) : () => 0; };

  const paint = (seconds = 0) => {
    if (!city) return;
    const here = view();
    fly(here, seconds); strike(); shine(seconds); hang();
    city.wind = soft(0.35, 0.9, Math.sin(clock * 0.19) * 0.5 + 0.5) * 0.9;
    const all = traffic.things(true, awake());
    city.draw(clock, here, [...run(), ...glow(), ...all]);
    ways = ways.filter(({ lasts, began }) => clock - began < lasts + RUN.stays + RUN.goes);
  };
  const busy = () => walking() || wave !== null || ways.length > 0 || hand.power > 0.05;
  /**
   * When it no longer moves, because somebody asked or because the telephone cannot, the city stays as they were looking at it, whole and
   * in all its points: it never goes back to the night that the page came with in the middle of the day.
   */
  const keep = () => {
    if (!city || !scene.isConnected) return;
    step = 0; fit(); paint();
    const still = Object.assign(document.createElement('canvas'), { width: paper.width, height: paper.height, className: 'cy-life is-on is-still' });
    still.getContext('2d')?.drawImage(paper, 0, 0); clear(); ground.after(still);
    paper.classList.remove('is-on'); scene.classList.remove('is-drawn');
  };
  const turn = (now: number) => {
    frame = requestAnimationFrame(turn);
    const pace = few ? LIGHT : busy() ? LIVELY : CALM;
    const wait = now - last;
    if (wait < 1000 / pace - 3) return;
    slow = last && wait > 1000 / pace + 26 && wait < 400 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > SLOW) { slow = 0; step += 1; if (step < 3) fit(); else if (step === 3) few = true; else { stop(); keep(); over = true; return; } }
    last = now;
    const seconds = Math.min(0.1, wait / 1000);
    clock += seconds; traffic.go(seconds);
    paint(seconds);
    if (writing()) stop();
  };
  /** While somebody writes the city waits, except for as long as it takes to show them what was found. */
  const writing = () => document.activeElement instanceof HTMLInputElement && performance.now() > shows;
  const go = () => { if (!frame && !over && city && seen && !document.hidden && !writing()) { last = 0; frame = requestAnimationFrame(turn); } };
  const stop = () => { cancelAnimationFrame(frame); frame = 0; };
  const again = () => { if (document.hidden || !seen || writing()) stop(); else go(); };

  // ── The hand. A name, a button and a card answer by themselves; everywhere else, it is the city that is touched. ──
  const place = ({ clientX, clientY }: PointerEvent) => under(clientX, clientY);
  const other = (event: Event) => Boolean((event.target as Element).closest('a, button, .cy-walk-foot'));
  let began = { x: 0, y: 0, at: 0 };
  const follow = (event: PointerEvent) => { const at = place(event); hand.on = at !== null; if (at) [hand.x, hand.y] = at; };
  const press = (event: PointerEvent) => { if (other(event)) return; began = { x: event.clientX, y: event.clientY, at: event.timeStamp }; hand.down = true; follow(event); board?.remove(); go(); };
  const move = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') { aim[0] = (event.clientX / window.innerWidth - 0.5) * 26; aim[1] = (0.5 - event.clientY / window.innerHeight) * 9; if (!other(event)) hand.until = clock + 2.2; }
    if (hand.down || event.pointerType === 'mouse') follow(event);
  };
  const lift = (event: PointerEvent) => {
    if (!hand.down) return;
    hand.down = false;
    const tapped = event.type === 'pointerup' && event.timeStamp - began.at < 500 && Math.hypot(event.clientX - began.x, event.clientY - began.y) < 10;
    if (!tapped || other(event)) return;
    hand.until = clock + 1.1;
    const at = place(event);
    if (!at) return;
    const box = scene.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    send(at[0], at[1]);
    ears.hear?.('touch', x / box.width);
    // As near as a finger is wide, wherever in the city that is.
    const point = (Math.hypot(at[0] - CAMERA.at[0], at[1] - CAMERA.at[1]) * view().w) / (CAMERA.zoom * box.width);
    const found = streetAt(at[0], at[1], Math.max(8, 20 * point));
    if (found) tell(found, x, y);
    feel(found ? 'street' : 'touch');
  };
  let level: readonly [number, number] | null = null;
  // In the hand: how it was being held is straight ahead, and it is followed slowly.
  const tilt = ({ beta, gamma }: DeviceOrientationEvent) => {
    if (beta === null || gamma === null) return;
    level = level ? [level[0] + (gamma - level[0]) * 0.01, level[1] + (beta - level[1]) * 0.01] : [gamma, beta];
    aim[0] = within((gamma - level[0]) / 16, -1, 1) * 20; aim[1] = within((beta - level[1]) / 16, -1, 1) * 7;
  };
  const watch = new IntersectionObserver(([one]) => { seen = one?.isIntersecting ?? true; again(); }, { threshold: 0.08 });
  const measure = new ResizeObserver(() => { board?.remove(); fit(); paint(); });
  const typing = () => window.setTimeout(again, 0);

  void (async () => {
    const which = wide ? '-ancha' : '';
    const [facts] = await Promise.all([image(`/ciudad/datos${which}.webp`), shown.decode().catch(() => {})]);
    if (over) return;
    city = City.on(paper, { picture: shown, facts, span: wide ? [0, 1] : PICTURE.phone });
    if (!city) return;
    city.part = wide ? '-ancha' : '';
    fit(); paint();
    paper.classList.add('is-on'); scene.classList.add('is-drawn');
    able();
    if (!city.sky.suns[3]) clear();
    const [whole, near] = [new Set<string>(), (key: keyof typeof PLACES) => signs[Object.keys(PLACES).indexOf(key)]!.at];
    drawn.current = {
      look: () => { if (!frame) paint(); },
      wider: async (picture) => {
        const [all, form, ...two] = await Promise.all([image('/ciudad/datos-ancha.webp'), ...['forma', ...(came === null ? [] : ['dia', 'soles'])].map((name) => load(`${name}-ancha`).catch(() => undefined))]);
        if (over || !city || picture.naturalWidth > city.widest) return;
        whole.add('ancha'); city.show({ picture, facts: all, form, span: [0, 1] }); city.part = '-ancha'; read = -9;
        // By day the larger day comes with it, so that the night is not seen between the two.
        if (two[0] && two[1]) { asked = city.part; city.sunshine(two[0], two[1]); } else came = null;
        if (!frame) paint();
      },
      light: (key) => { if (!key) { chosen.at = null; return; } const [x, y] = near(key as keyof typeof PLACES); chosen.at = [x, y]; chosen.until = Infinity; send(x, y, 1, 3.1); ears.hear?.('place', PLACES[key as keyof typeof PLACES].foot[0]); feel('place', `/${key}`); },
    };
    told.found = find; told.moved = drawn.current.look;
    watch.observe(scene); measure.observe(scene);
    document.addEventListener('visibilitychange', again);
    document.addEventListener('focusin', typing); document.addEventListener('focusout', typing);
    scene.addEventListener('pointerdown', press); scene.addEventListener('pointermove', move); scene.addEventListener('pointerup', lift); scene.addEventListener('pointercancel', lift);
    if (!light) window.addEventListener('deviceorientation', tilt);
    go();
    // The water and the mist move already. What is heavier comes after them, and the city wakes when it is here.
    const [form, sheet] = await Promise.all([load(`forma${which}`), load('gente'), skyAt(Date.now()).sun.high > -15 ? dawn() : null]);
    if (over || !city) return;
    if (!whole.size) city.shape(form);
    city.people(sheet);
    const wake = () => { if (over || awoken) return; if (!frame) { window.setTimeout(wake, 400); return; } send(WAKES[0], WAKES[1], 1, 4.3, true); ears.hear?.('wakes'); };
    wake();
  })().catch(() => { awoken = true; /* Without its small pictures the city stays as it was. */ });

  return () => {
    if (!over) keep();
    over = true; stop(); watch.disconnect(); measure.disconnect(); board?.remove();
    told.found = told.moved = undefined;
    document.removeEventListener('visibilitychange', again);
    document.removeEventListener('focusin', typing); document.removeEventListener('focusout', typing);
    scene.removeEventListener('pointerdown', press); scene.removeEventListener('pointermove', move); scene.removeEventListener('pointerup', lift); scene.removeEventListener('pointercancel', lift);
    window.removeEventListener('deviceorientation', tilt);
    for (const { parts } of signs) for (const part of parts) part.style.transform = '';
    paper.classList.remove('is-on'); scene.classList.remove('is-drawn');
    drawn.current = { look: () => {}, wider: () => {}, light: () => {} };
    city?.end();
  };
}
