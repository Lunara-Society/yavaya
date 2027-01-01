import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { lookVisit } from '@/config/look-preview';
import { SERVICE_CATEGORY_KEYS } from '@/config/services';
import { en } from '@/i18n/dictionaries/en';
import { es } from '@/i18n/dictionaries/es';
import { Hours, STREETS } from '@/ui/ciudad/engine';
import { CAMERA, FIRST, MINIATURE, MINIATURE_WIDTH, PICTURE, PLACES, SHORTCUTS, SIGN, WINDOWS } from '@/ui/ciudad/places';
import { PUBLISH } from '@/ui/ciudad/publish';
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
    const wanted = [...['720', '900', '1080'].map((w) => `granada-${w}`), ...['1440', '2400', '3840'].map((w) => `granada-ancha-${w}`), ...HOUSES.flatMap(({ key }) => ['', '-280', '-a', '-b', '-c'].map((part) => `lugar-${key}${part}`))].flatMap((name) => [`${name}.avif`, `${name}.webp`]);
    const missing = [...wanted, ...HOUSES.map(({ key }) => `luz-${key}.webp`), 'datos.webp', 'datos-ancha.webp', 'compartir.jpg'].filter((file) => !existsSync(join(PICTURES, file)));
    expect(missing).toEqual([]);
  });

  it('does not weigh on a telephone with little signal', () => {
    // The first thing that is seen, and what it needs to move: less than one photograph of a telephone.
    expect(kb('granada-720.avif')).toBeLessThan(60);
    expect(kb('granada-900.avif')).toBeLessThan(75);
    expect(kb('granada-1080.avif')).toBeLessThan(90);
    expect(kb('datos.webp')).toBeLessThan(70);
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
  const whole = { x: 0, y: 0, w: 1, h: 1 };

  it('is one thing at a time, with quiet after each, and nothing appears or goes at once', () => {
    for (const seed of [7, 41, 2027]) {
      const hours = new Hours(WINDOWS, luck(seed));
      let [quiet, events, before, busy, shortest] = [0, 0, 0, false, Infinity];
      for (let second = 0; second < 1200; second += 0.05) {
        const { lights, wind } = hours.at(second, whole);
        expect(lights.length).toBeLessThanOrEqual(1);
        expect(lights.length === 0 || wind === 0).toBe(true);
        const power = lights[0]?.power ?? wind;
        expect(Math.abs(power - before), `at ${second.toFixed(2)}`).toBeLessThan(0.12);
        if (power > 0) { if (!busy) { events += 1; if (events > 1) shortest = Math.min(shortest, quiet); quiet = 0; } busy = true; } else { busy = false; quiet += 0.05; }
        before = power;
      }
      expect(shortest).toBeGreaterThan(2);
      // In twenty minutes, something every few seconds: neither empty nor restless.
      expect(events).toBeGreaterThan(60); expect(events).toBeLessThan(160);
    }
  });

  it('lights only windows that are seen, and passes only along streets that are there', () => {
    const [from, to] = PICTURE.phone;
    const phone = { x: from, y: 0, w: to - from, h: 1 };
    const hours = new Hours(WINDOWS, luck(5));
    for (let second = 0; second < 600; second += 0.1) for (const { x, size } of hours.at(second, phone).lights) if (size > 0.0092 && size < 0.02) expect(x > from - 0.05 && x < to + 0.05).toBe(true);
    for (const street of STREETS) { expect(street.length).toBeGreaterThan(2); for (const [, , metres] of street) expect(metres).toBeGreaterThan(90); }
    for (const [x, y, metres] of WINDOWS) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1); expect(y).toBeGreaterThan(0.3); expect(metres).toBeGreaterThan(90); }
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
