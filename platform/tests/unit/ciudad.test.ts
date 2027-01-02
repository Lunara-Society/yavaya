import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { lookVisit } from '@/config/look-preview';
import { SERVICE_CATEGORY_KEYS } from '@/config/services';
import { en } from '@/i18n/dictionaries/en';
import { es } from '@/i18n/dictionaries/es';
import { ears } from '@/ui/ciudad/ears';
import { begins } from '@/ui/ciudad/where';
import { groundAt, pointAt, see } from '@/ui/ciudad/engine';
import { clockIn, hourIn, lifeAt, tolls } from '@/ui/ciudad/hour';
import { CAMERA, FIRST, MINIATURE, MINIATURE_WIDTH, PICTURE, PLACES, SHORTCUTS, SIGN } from '@/ui/ciudad/places';
import { PUBLISH } from '@/ui/ciudad/publish';
import { lightAt, skyAt } from '@/ui/ciudad/sky';
import { CORNERS, WALKS, WAYS } from '@/ui/ciudad/streets';
import { CELLS, look, SHEET, Traffic, wayTo } from '@/ui/ciudad/traffic';
import { WINDOWS } from '@/ui/ciudad/windows';
import { doorOf } from '@/ui/plaza/ask';
import { HOUSES, houseOf } from '@/ui/plaza/houses';

/**
 * "La ciudad" (docs/LOOK.md): the night of the site, as far as it can be checked without opening a page. What needs one (what a
 * thumb touches, what fits a telephone, letters over the picture) is measured by tests/look/standard.cjs.
 */
const ROOT = join(__dirname, '..', '..');
const read = (file: string) => readFileSync(join(ROOT, 'src/ui/ciudad', file), 'utf8');
const [CSS, HOME] = [read('ciudad.css'), read('portada.css')];
const PICTURES = join(ROOT, 'public/ciudad');
const kb = (file: string) => statSync(join(PICTURES, file)).size / 1024;

function light(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
const rule = CSS.slice(CSS.indexOf('\nhtml:root[data-look="plaza"][data-city]'));
const C = Object.fromEntries([...rule.slice(0, rule.indexOf('}')).matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\b/g)].map((one) => [one[1]!, one[2]!])) as Record<string, string>;
const PAPERS = ['bg', 'bg-deep', 'surface', 'surface-2'].map((name) => C[name]!);

describe('the light of the city', () => {
  it('can be read on every paper of the night, by eyes that are not young either', () => {
    for (const paper of PAPERS) {
      expect(contrast(C.text!, paper)).toBeGreaterThanOrEqual(7);
      for (const name of ['text-2', 'text-3', 'mint', 'gold', 'accent-strong', 'color-positive', 'color-caution', 'color-critical', 'color-info']) expect(contrast(C[name]!, paper), `${name} on ${paper}`).toBeGreaterThanOrEqual(4.5);
      // The line around what is written in or pressed is how one knows that it is there.
      expect(contrast(C['line-strong']!, paper), `line-strong on ${paper}`).toBeGreaterThanOrEqual(3);
    }
    for (const [letters, under] of [['go-ink', 'go'], ['accent-ink', 'accent'], ['sun-ink', 'sun']] as const) expect(contrast(C[letters]!, C[under]!), letters).toBeGreaterThanOrEqual(7);
    expect(contrast(C['accent-strong']!, C['accent-soft']!)).toBeGreaterThanOrEqual(4.5);
  });

  it('stops being true at once when the owner turns it off, or somebody chooses the day', () => {
    /** The commas between selectors, and not the ones inside :is(…). */
    const each = (list: string) => { const parts = ['']; let deep = 0; for (const letter of list) { if (letter === '(') deep += 1; if (letter === ')') deep -= 1; if (letter === ',' && deep === 0) parts.push(''); else parts[parts.length - 1] += letter; } return parts; };
    const all = `${CSS}\n${HOME}`.replace(/\/\*[\s\S]*?\*\//g, '');
    const loose = [...all.matchAll(/(?<=^|[}{;])\s*([^{};]*)\{/g)].flatMap((one) => each(one[1]!)).map((one) => one.trim()).filter((one) => one && !/^(@|from|to|\d)/.test(one) && !/\[data-city\]\[data-theme="dark"\]/.test(one) && !/\.cy-/.test(one));
    expect(all.match(/\[data-city\]/g)!.length).toBeGreaterThan(60);
    expect(loose).toEqual([]);
  });

  it('has no glass, no glow around a card, and nothing that moves without end', () => {
    for (const styles of [CSS, HOME]) {
      expect(styles).not.toMatch(/backdrop-filter:(?!\s*none)/);
      expect(styles).not.toMatch(/animation[^;]*infinite/);
      expect(styles).not.toMatch(/filter:\s*(drop-shadow|blur)/);
      // A shadow here is a ring or a soft dark, never a colour that shines.
      for (const [, shadow] of styles.matchAll(/box-shadow:\s*([^;}]+)/g)) expect(/#(?:36f5d0|ffc653)/i.test(shadow!) && /\d{2,}px/.test(shadow!), shadow).toBe(false);
    }
  });

  it('asks whoever does not want movement for none', () => expect(HOME).toMatch(/prefers-reduced-motion/));
});

describe('the picture of the city', () => {
  it('is whole, in both kinds of file, for a telephone and for a computer', () => {
    const wanted = [...['720', '900', '1080'].map((w) => `granada-${w}`), ...['1440', '2400', '3840'].map((w) => `granada-ancha-${w}`), ...HOUSES.flatMap(({ key }) => ['', '-280', '-a', '-b', '-c'].map((part) => `lugar-${key}${part}`)), 'forma', 'forma-ancha', 'gente'].flatMap((name) => [`${name}.avif`, `${name}.webp`]);
    const missing = [...wanted, ...HOUSES.map(({ key }) => `luz-${key}.webp`), 'datos.webp', 'datos-ancha.webp', 'compartir.jpg'].filter((file) => !existsSync(join(PICTURES, file)));
    expect(missing).toEqual([]);
  });

  it('does not weigh on a telephone with little signal', () => {
    // The first thing that is seen, and what it needs to move: less than one photograph of a telephone.
    expect(kb('granada-720.avif')).toBeLessThan(60);
    expect(kb('granada-900.avif')).toBeLessThan(75);
    expect(kb('granada-1080.avif')).toBeLessThan(90);
    expect(kb('datos.webp') + kb('forma.avif') + kb('gente.avif')).toBeLessThan(155);
    expect(kb('granada-ancha-1440.avif')).toBeLessThan(110);
    for (const { key } of HOUSES) {
      expect(kb(`lugar-${key}-280.avif`), key).toBeLessThan(10);
      expect(kb(`lugar-${key}.avif`), key).toBeLessThan(30);
    }
  });

  it('is as tall as the page was told, so that nothing jumps when it arrives', async () => {
    for (const { key } of HOUSES) {
      const { width, height } = await sharp(join(PICTURES, `lugar-${key}.webp`)).metadata();
      expect([width, height], key).toEqual([MINIATURE_WIDTH, MINIATURE[key]]);
    }
    const { width, height } = await sharp(join(PICTURES, 'granada-ancha-1440.webp')).metadata();
    expect(width! / height!).toBeCloseTo(PICTURE.ratio, 2);
    // The sheet with the cars and the people: with sides that are powers of two, or from far it flickers on a telephone.
    const sheet = await sharp(join(PICTURES, 'gente.webp')).metadata();
    expect([sheet.width, sheet.height]).toEqual([SHEET.width, SHEET.height]);
    for (const [left, top, w, h, turns, moments] of Object.values(CELLS)) { expect(left + w * turns * moments).toBeLessThanOrEqual(SHEET.width); expect(top + h).toBeLessThanOrEqual(SHEET.height); }
  });

  it('has each of the fifteen places inside it, and the first four where a telephone shows them, one clear of the other', () => {
    expect(Object.keys(PLACES).sort()).toEqual(HOUSES.map(({ key }) => key).sort());
    for (const [key, { foot, label, light: box }] of Object.entries(PLACES)) {
      for (const value of [...foot, ...label]) { expect(value, key).toBeGreaterThan(0); expect(value, key).toBeLessThan(1); }
      // A name stands over its light and not under it, and the foot of its beam is in its own pool of light.
      expect(label[1], key).toBeLessThan(foot[1]);
      expect(foot[0], key).toBeGreaterThan(box[0]); expect(foot[0], key).toBeLessThan(box[0] + box[2]);
      expect(foot[1], key).toBeGreaterThan(box[1]); expect(foot[1], key).toBeLessThan(box[1] + box[3]);
    }
    const [from, to] = PICTURE.phone;
    const names = FIRST.map((key) => PLACES[key].label);
    for (const [x] of names) { expect(x).toBeGreaterThan(from + 0.05); expect(x).toBeLessThan(to - 0.05); }
    names.forEach((one, i) => names.slice(i + 1).forEach((other) => expect(Math.abs(one[0] - other[0]) > 0.2 || Math.abs(one[1] - other[1]) > 0.03).toBe(true)));
    for (const { key } of HOUSES) expect(SIGN[key]).toBeTruthy();
  });

  it('keeps the four real places as they are in Granada, seen from the north with the lake on the left', () => {
    // The office on its corner, then the park, then the cathedral across the street from it, and the market four blocks farther on.
    const { work, community, sanctuary, mercadito } = PLACES;
    expect([...FIRST].sort()).toEqual(['community', 'mercadito', 'sanctuary', 'work']);
    expect([work.far, community.far, sanctuary.far, mercadito.far]).toEqual([...[work.far, community.far, sanctuary.far, mercadito.far]].sort((a, b) => a - b));
    expect(mercadito.far - community.far).toBeGreaterThan(200);
    // Every place is on the ground of the same picture that the lake moves in: a new drawing brings all its numbers or none.
    for (const [key, { foot, far }] of Object.entries(PLACES)) expect(Math.abs(CAMERA.height / (foot[1] * CAMERA.slope - CAMERA.rise) - far), key).toBeLessThan(6);
    // The cathedral has the lake behind it and the park before it; the market is on the other side, inland.
    expect(sanctuary.foot[0]).toBeLessThan(community.foot[0]);
    expect(community.foot[0]).toBeLessThan(mercadito.foot[0]);
    expect(mercadito.foot[1]).toBeLessThan(community.foot[1]);
  });
});

describe('what the city offers', () => {
  it('leads only to pages that exist, by the names that they have', () => {
    const page = (href: string) => existsSync(join(ROOT, 'src/app', href, 'page.tsx'));
    const words = es as Record<string, string>;
    for (const [house, ways] of Object.entries(SHORTCUTS)) for (const [label, href] of ways) { expect(page(href), `${house}: ${href}`).toBe(true); expect(words[label], label).toBeTruthy(); expect((en as Record<string, string>)[label], label).toBeTruthy(); }
    for (const { href, label, house, key } of PUBLISH) { expect(page(href), href).toBe(true); expect(words[label], label).toBeTruthy(); expect(houseOf(house), key).toBeTruthy(); }
    expect(new Set(PUBLISH.map(({ key }) => key)).size).toBe(PUBLISH.length);
  });

  it('has a door of light for each of its places, known by the address of its first page (doors.ts)', () => {
    for (const { key, href } of HOUSES) expect(href).toBe(`/${key}`);
    expect(Object.keys(MINIATURE).sort()).toEqual(HOUSES.map(({ key }) => key).sort());
  });

  it('has no sound until the first click, and none where it could hurt or disturb somebody', () => {
    expect(ears).toEqual({});
    for (const path of ['/', '/en', '/mercadito', '/en/work/posts/1', '/bus', '/districts']) expect(begins(path), path).toBe(true);
    for (const path of ['/violeta', '/en/violeta/privado', '/salud', '/sanctuary/prayer', '/llego', '/roxi/chat', '/en/roxi', '/mirador', '/felicita', '/login', '/admin']) expect(begins(path), path).toBe(false);
    // Neither with a click that goes there.
    for (const to of ['/violeta', '/en/salud', '/sanctuary', '/llego']) expect(begins('/', to), to).toBe(false);
    for (const to of ['/mercadito', '/en', '/roxi/escudo']) expect(begins('/', to), to).toBe(true);
  });

  it('takes what they wrote to Roxi\'s page whole: with a step inside the site her page is there before the address is', () => {
    expect(read('said.tsx').match(/<a [^>]*toRoxi\(/g)).toHaveLength(2);
    for (const file of ['said.tsx', 'home.tsx']) expect(read(file)).not.toMatch(/<Link[^>]*(toRoxi|#di=)/);
  });

  it('opens the page that is for a word, and leaves a sentence and a thing to whoever answers them', () => {
    expect(doorOf('plomero')).toMatchObject({ house: 'services', trade: 'home_repairs' });
    expect(doorOf('busco una plomera')).toMatchObject({ trade: 'home_repairs' });
    expect(doorOf('trabajo de cocinero')).toEqual({ href: '/work?q=cocinero', house: 'work' });
    expect(doorOf('bus')).toMatchObject({ href: '/bus' });
    expect(doorOf('bus a Masaya')).toMatchObject({ href: '/movilidad' });
    expect(doorOf('pdf')).toMatchObject({ tool: 'papeles' });
    // A page that is nobody's house goes by a name of its own, and it exists.
    for (const said of ['cómo publico', 'borrar mi cuenta']) { const { href, name } = doorOf(said)!; expect(existsSync(join(ROOT, 'src/app', href, 'page.tsx')), href).toBe(true); expect((es as Record<string, string>)[name!], name).toBeTruthy(); }
    for (const said of ['refrigeradora', '¿cuánto cuesta el arroz?', 'necesito que alguien me ayude con el techo de mi casa', '', '?']) expect(doorOf(said), said).toBeNull();
    // Each trade that it knows is a kind of help that Servicios has.
    for (const said of ['plomero', 'jardinero', 'mecánico', 'niñera', 'abogado', 'barbero', 'fotógrafo']) expect(SERVICE_CATEGORY_KEYS as readonly string[]).toContain(doorOf(said)?.trade);
  });
});

describe('the life of the city', () => {
  /** The same luck every time. */
  const luck = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const corner = (i: number) => [CORNERS[i * 2]!, CORNERS[i * 2 + 1]!] as const;
  const pieces = [...WAYS, ...WALKS].reduce<(readonly [readonly [number, number], readonly [number, number]])[]>((all, _, i, flat) => (i % 2 ? all : [...all, [corner(flat[i]!), corner(flat[i + 1]!)]]), []);
  /** How far a point is from the nearest street. */
  const off = (x: number, y: number) => Math.min(...pieces.map(([[ax, ay], [bx, by]]) => { const [dx, dy] = [bx - ax, by - ay]; const k = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - dx * k, y - ay - dy * k); }));
  const standing = (traffic: Traffic) => traffic.things().filter(({ cell, at }) => cell && at[2] >= 0 && cell[1] !== CELLS.stall[1] / SHEET.height);

  it('goes along the real streets, without leaving them and without jumping, for as long as somebody looks', () => {
    for (const i of [...WAYS, ...WALKS]) expect(CORNERS[i * 2 + 1], `corner ${i}`).toBeTypeOf('number');
    const traffic = new Traffic(60, 60, luck(7));
    let farthest = 0;
    for (let second = 0; second < 600; second += 0.1) {
      traffic.go(0.1);
      if (Math.round(second * 10) % 70) continue;
      const now = standing(traffic);
      // Everybody is still going about, and nobody has left the town.
      expect(now.length).toBeGreaterThan(40);
      for (const { at } of now) farthest = Math.max(farthest, off(at[0], at[1]));
    }
    expect(farthest).toBeLessThan(6);
    const one = new Traffic(1, 0, luck(11));
    const where = () => standing(one)[0]!.at;
    for (let i = 0, before = where(); i < 9000; i += 1) { one.go(1 / 30); const now = where(); expect(Math.hypot(now[0] - before[0], now[1] - before[1])).toBeLessThan(0.9); before = now; }
  });

  it('shows the back of what goes away, and the lamps of what comes', () => {
    const before = [CAMERA.at[0], CAMERA.at[1] - 500] as const;
    const [away, comes] = [look('bus', before, -Math.PI / 2), look('bus', before, Math.PI / 2)];
    expect(away.comes).toBeCloseTo(-1); expect(comes.comes).toBeCloseTo(1);
    expect(away.cell![0]).toBeCloseTo(CELLS.bus[0] / SHEET.width); expect(comes.cell![0]).toBeCloseTo((CELLS.bus[0] + CELLS.bus[2] * 8) / SHEET.width);
  });

  it('has nobody in it before the wave that wakes it has passed, and then little by little', () => {
    const traffic = new Traffic(60, 60, luck(3));
    expect(traffic.things(true, () => 0).filter(({ kind }) => kind !== 'shade')).toEqual([]);
    const half = traffic.things(true, (x) => (x < 0 ? 1 : 0)).filter(({ kind }) => kind !== 'shade');
    expect(half.length).toBeGreaterThan(20);
    expect(half.every(({ at }) => at[0] < 0)).toBe(true);
  });

  it('is as busy as the hour is: an evening full, and three in the morning with almost nobody and its windows dark', () => {
    for (let hour = 0; hour < 24; hour += 0.25) for (const [what, much] of Object.entries(lifeAt(hour))) { expect(much, `${what} at ${hour}`).toBeGreaterThanOrEqual(0); expect(much, `${what} at ${hour}`).toBeLessThanOrEqual(1); }
    const traffic = new Traffic(170, 130, luck(5));
    const count = (hour: number) => { traffic.life = lifeAt(hour); const now = traffic.things(); return { about: standing(traffic).length, dark: now.filter(({ kind }) => kind === 'shade').length, all: now.length }; };
    const [evening, late] = [count(18), count(3)];
    expect(late.about).toBeLessThan(evening.about * 0.12); expect(late.about).toBeGreaterThan(0);
    expect(late.dark).toBeGreaterThan((WINDOWS.length / 5) * 0.7); expect(evening.dark).toBeLessThan((WINDOWS.length / 5) * 0.32);
    // Nobody is there at one moment and gone at the next: from one minute to another only a few change.
    for (let hour = 18; hour < 27; hour += 1 / 60) { const [a, b] = [count(hour % 24), count((hour + 1 / 60) % 24)]; expect(Math.abs(a.about - b.about)).toBeLessThan(5); expect(a.all).toBeLessThan(900); }
  });

  it('has its lamps out by day, and nobody puts out the light of a window that has none', () => {
    const traffic = new Traffic(60, 60, luck(9));
    traffic.lamps = 0; traffic.bright = 1; traffic.life = lifeAt(12);
    const now = traffic.things();
    expect(standing(traffic).length).toBeGreaterThan(40);
    expect(now.filter(({ cell, kind }) => !cell && kind !== 'steam')).toEqual([]);
  });

  it('never has more in it than can be drawn, nor a street of dark windows', () => {
    const traffic = new Traffic(170, 130, luck(2027));
    const homes = WINDOWS.length / 5;
    for (let second = 0; second < 300; second += 3) {
      traffic.go(3);
      const now = traffic.things();
      expect(now.length).toBeLessThan(900);
      expect(now.filter(({ kind }) => kind === 'shade').length).toBeLessThan(homes * 0.32);
    }
    for (let i = 0; i < WINDOWS.length; i += 5) { const [x, y, w, h, far] = WINDOWS.slice(i, i + 5) as [number, number, number, number, number]; expect(x - w).toBeGreaterThan(-8); expect(x + w).toBeLessThan(1008); expect(y + h).toBeLessThan(1008); expect(far).toBeGreaterThan(300); }
  });

  it('finds the way of a light along the real streets to each place that has a street, without a jump', () => {
    const corners = Array.from({ length: CORNERS.length / 2 }, (_, i) => [CORNERS[i * 2]!, CORNERS[i * 2 + 1]!] as const);
    // From under the box, as a telephone and a wide screen have it.
    for (const from of [[-95, 190], [-160, 230], [-60, 320]] as const) for (const [key, { foot, far }] of Object.entries(PLACES)) {
      const [x, y] = pointAt(foot[0], foot[1], far);
      const way = wayTo(from, [x, y]);
      expect(way.length, key).toBeGreaterThan(3);
      const [first, last] = [way[0]!, way.at(-1)!];
      expect(Math.min(...corners.map(([a, b]) => Math.hypot(a - first.at[0], b - first.at[1]))), key).toBeLessThan(8);
      expect(Math.hypot(last.at[0] - x, last.at[1] - y), key).toBeLessThan(key === 'campo' ? 100 : 12);
      // Each piece begins where the one before it ends, and it is never more than a street's detour.
      for (const [i, b] of way.slice(1).entries()) { const a = way[i]!; expect(Math.hypot(b.at[0] - b.along[0] - a.at[0] - a.along[0], b.at[1] - b.along[1] - a.at[1] - a.along[1]), key).toBeLessThan(0.01); expect(b.gone).toBeGreaterThan(a.gone); }
      expect(last.gone, key).toBeLessThan(1100);
    }
    // In the middle of the lake no street goes near.
    expect(wayTo([0, 0], [700, -700])).toEqual([]);
  });

  it('knows which point of the street is under a finger, and puts it back where it was', () => {
    for (const { foot } of Object.values(PLACES)) {
      const [x, y] = groundAt(foot[0], foot[1])!;
      const back = see([x, y, 0]);
      expect(back.x).toBeCloseTo(foot[0], 4); expect(back.y).toBeCloseTo(foot[1], 4);
    }
    expect(groundAt(0.5, 0.1)).toBeNull();
    // Also when the city has moved, as in the walk: the light stays under the finger.
    for (const cam of [[22, -9, 30], [-18, 6, 4]] as const) for (const still of [1 / 480, 1 / 900]) {
      const [x, y] = groundAt(0.62, 0.7, cam, still)!;
      const back = see([x, y, 0], cam, still);
      expect(back.x).toBeCloseTo(0.62, 2); expect(back.y).toBeCloseTo(0.7, 2);
    }
    // The cathedral is where it is: across from the park, whose corner is the middle of every measure.
    const [x, y] = pointAt(...PLACES.community.foot, PLACES.community.far);
    expect(Math.hypot(x, y)).toBeLessThan(90);
  });
});

describe('seeing it before everybody else', () => {
  it('begins with the link, lasts in that browser, and ends when they say so', () => {
    expect(lookVisit({ param: 'ciudad', cookie: undefined })).toBe('arrives');
    expect(lookVisit({ param: null, cookie: 'ciudad' })).toBe('stays');
    expect(lookVisit({ param: 'no', cookie: 'ciudad' })).toBe('leaves');
    for (const cookie of [undefined, '', 'plaza', 'ciudad ']) expect(lookVisit({ param: null, cookie })).toBeNull();
    expect(lookVisit({ param: 'otra', cookie: undefined })).toBeNull();
  });
});

describe('the real hour of Granada', () => {
  const at = (when: string) => Date.parse(when);

  it('is six hours behind Greenwich, in summer and in winter, wherever whoever looks is', () => {
    expect(hourIn(at('2027-01-02T15:00:00Z'))).toBeCloseTo(9); expect(hourIn(at('2027-07-02T03:30:00Z'))).toBeCloseTo(21.5);
    expect(clockIn(at('2027-01-02T15:07:00Z'), 'en')).toMatch(/^9:07\sAM$/); expect(clockIn(at('2027-01-03T05:59:00Z'), 'es')).toMatch(/^11:59/);
  });

  it('has the moon where it really was: over the sun in the eclipses of the sun, and across from it, whole, in those of the moon', () => {
    for (const when of ['2024-04-08T18:17:00Z', '2027-02-06T16:00:00Z', '2027-08-02T10:07:00Z']) { const { sun, moon } = skyAt(at(when)); expect(moon.lit, when).toBeLessThan(0.001); expect(Math.abs(moon.high - sun.high), when).toBeLessThan(1); }
    for (const when of ['2025-03-14T06:59:00Z', '2026-03-03T11:34:00Z']) { const { sun, moon } = skyAt(at(when)); expect(moon.lit, when).toBeGreaterThan(0.999); expect(Math.abs(moon.high + sun.high), when).toBeLessThan(1); }
    // A week after it was new it is half of it, it grows, and its light comes from where the sun went down: from the right, facing south.
    const half = skyAt(at('2027-01-15T01:00:00Z')).moon;
    expect(half.grows).toBe(true); expect(half.lit).toBeGreaterThan(0.35); expect(half.lit).toBeLessThan(0.65);
  });

  it('sees the sun come up in the east a little after six in January, and go down in the west before six', () => {
    const [up, down] = [skyAt(at('2027-01-02T12:08:00Z')).sun, skyAt(at('2027-01-02T23:29:00Z')).sun];
    for (const one of [up, down]) expect(Math.abs(one.high)).toBeLessThan(1.5);
    expect(up.towards).toBeGreaterThan(100); expect(up.towards).toBeLessThan(125); expect(down.towards).toBeGreaterThan(235); expect(down.towards).toBeLessThan(260);
  });

  it('is day by day and night by night, with the lamps lit in only one of them, and no jump between the two', () => {
    const sun = (when: string) => lightAt(skyAt(at(when)).sun);
    const [noon, night, morning, afternoon] = ['2027-01-02T18:00:00Z', '2027-01-03T04:00:00Z', '2027-01-02T14:00:00Z', '2027-01-02T21:30:00Z'].map(sun) as [ReturnType<typeof sun>, ReturnType<typeof sun>, ReturnType<typeof sun>, ReturnType<typeof sun>];
    expect(noon.bright).toBe(1); expect(noon.lamps).toBe(0); expect(noon.suns[3]).toBe(1); expect(noon.suns[1]).toBeGreaterThan(0.95);
    expect(night.bright).toBe(0); expect(night.lamps).toBe(1); expect(night.suns[3]).toBe(0);
    expect(morning.suns[0]).toBeGreaterThan(0.9); expect(afternoon.suns[2]).toBeGreaterThan(0.9);
    let before = sun('2027-01-02T06:00:00Z');
    for (let minute = 1; minute <= 24 * 60; minute += 1) {
      const now = lightAt(skyAt(at('2027-01-02T06:00:00Z') + minute * 60_000).sun);
      for (const [i, one] of [...now.light, ...now.suns].entries()) { expect(one, `${i} at minute ${minute}`).toBeGreaterThanOrEqual(0); expect(Math.abs(one - [...before.light, ...before.suns][i]!), `${i} at minute ${minute}`).toBeLessThan(0.07); }
      expect(now.suns[0] + now.suns[1] + now.suns[2]).toBeCloseTo(1);
      before = now;
    }
  });

  it('has every picture of the day, light enough for a prepaid telephone, and the same size as what it lies on', async () => {
    for (const [name, most] of [['dia', 90], ['soles', 75], ['dia-ancha', 190], ['soles-ancha', 140]] as const) {
      expect(kb(`${name}.avif`), name).toBeLessThan(most); expect(kb(`${name}.webp`), name).toBeLessThan(most * 1.7);
      const { width, height } = await sharp(join(PICTURES, `${name}.webp`)).metadata();
      expect(width! / height!, name).toBeCloseTo(PICTURE.ratio * (name.endsWith('ancha') ? 1 : PICTURE.phone[1] - PICTURE.phone[0]), 2);
    }
  });

  it('rings as many as it is at the hour and a small one for each quarter, and the same stroke never twice', () => {
    const ring = (from: string, seconds: number) => { const out: { at: number; deep: boolean }[] = []; for (let i = 0; i < seconds; i += 1) out.push(...tolls(at(from) + i * 1000, at(from) + i * 1000 + 1000)); return out; };
    for (const [from, deep] of [['2027-01-02T14:59:30Z', 9], ['2027-01-02T17:59:30Z', 12], ['2027-01-03T05:59:30Z', 12], ['2027-01-02T18:59:30Z', 1]] as const) { const all = ring(from, 90); expect(all.filter((one) => one.deep), from).toHaveLength(deep); expect(all, from).toHaveLength(deep); expect(all[0]!.at, from).toBe(at(from) + 30_000); }
    expect(ring('2027-01-02T15:14:30Z', 90)).toEqual([{ at: at('2027-01-02T15:15:00Z'), deep: false }]);
    expect(ring('2027-01-02T15:44:30Z', 90)).toHaveLength(3);
    expect(ring('2027-01-02T15:02:00Z', 600)).toEqual([]);
  });
});
