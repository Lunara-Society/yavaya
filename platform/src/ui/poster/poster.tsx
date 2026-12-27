'use client';

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { POSTER, POSTER_COIN, POSTER_KINDS, POSTER_SHAPES, type PosterKind, type PosterShape } from '@/config/poster';
import type { PosterWords } from '@/i18n/poster';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { drawPoster, type Poster as Drawn, type Row } from './draw';
import { readPoster, takeText, type Begun } from './link';
import { LAYOUTS, PALETTE_NAMES, PALETTES, type Layout, type PaletteName } from './looks';

const FACES = ['600 40px "Fraunces"', '700 40px "Fraunces"', '500 40px "Jakarta"', '600 40px "Jakarta"', '700 40px "Jakarta"', '800 40px "Jakarta"'];
/** Only an amount: "80", "1,500" and "12.50". Rejects "C$80" and "Entrada libre". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%5B%5Cd%2C%5D*%28%3F%3A%5C.%5Cd%7B1%2C2%7D%29%3F%24 */
const AMOUNT = /^\d[\d,]*(?:\.\d{1,2})?$/;
/** A thing and what it costs, at the end of a line: "Sopa de res 120", "Café - C$25", "Pan: 10.50". Rejects "De 8 a 5 p. m.". Tester: https://regex101.com/?flavor=javascript&flags=u&regex=%5E%28.%2B%3F%29%5B%5Cs.%3A%E2%80%93%E2%80%94-%5D%2B%28%5BA-Z%5D%7B0%2C3%7D%5Cp%7BSc%7D%3F%5Cs%3F%5Cd%5B%5Cd%2C%5D*%28%3F%3A%5C.%5Cd%7B1%2C2%7D%29%3F%29%24 */
const PRICED = /^(.+?)[\s.:–—-]+([A-Z]{0,3}\p{Sc}?\s?\d[\d,]*(?:\.\d{1,2})?)$/u;
/** "nacatamales-frescos" for the name of a file. Matches " " and "ñ"; rejects "a" and "7". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5Ea-z0-9%5D%2B */
const NOT_IN_A_FILE = /[^a-z0-9]+/g;
/** The accents, once they are apart from their letters. Matches the one of "í"; rejects "i". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5Cp%7BM%7D */
const ACCENTS = /\p{M}/gu;

/** What each kind is asked for, besides its title. A notice has no price, and only a list has a list. */
const ASKS: Record<PosterKind, ReadonlyArray<'line' | 'price' | 'rows' | 'foot'>> = {
  sell: ['price', 'line', 'foot'], menu: ['rows', 'line', 'foot'], service: ['line', 'price', 'foot'], notice: ['line', 'foot'], event: ['line', 'price', 'foot'],
};
/** The design and the colour that each one begins with. They change it with one touch. */
const BEGINS: Record<PosterKind, readonly [Layout, PaletteName]> = { sell: ['arch', 'mango'], menu: ['full', 'selva'], service: ['block', 'lago'], notice: ['frame', 'masa'], event: ['arch', 'jamaica'] };

/** Their photo, no larger than it will be drawn, and with it nothing that the camera wrote inside. */
async function photoFrom(file: Blob): Promise<HTMLCanvasElement | null> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  if (!image) return null;
  const k = Math.min(1, POSTER.photo / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * k); canvas.height = Math.round(image.height * k);
  canvas.getContext('2d', { willReadFrequently: true })!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}
/** Brings a dark photo to daylight: the middle of what is seen goes to the middle of what can be, and nothing that was white burns. */
function brighter(photo: HTMLCanvasElement): HTMLCanvasElement {
  const { width, height } = photo;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d')!;
  const dots = photo.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, width, height);
  const { data } = dots;
  const seen = new Uint32Array(256);
  let count = 0;
  for (let i = 0; i < data.length; i += 64) { seen[Math.round(0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!)]! += 1; count += 1; }
  const at = (share: number): number => { let sum = 0; for (let v = 0; v < 256; v += 1) { sum += seen[v]!; if (sum >= count * share) return v; } return 255; };
  const [low, middle, high] = [at(0.01), at(0.5), at(0.99)];
  const span = Math.max(40, high - low);
  const gamma = Math.min(1, Math.max(0.55, Math.log(0.52) / Math.log(Math.min(0.95, Math.max(0.05, (middle - low) / span)))));
  const table = Uint8ClampedArray.from({ length: 256 }, (_, v) => 255 * Math.pow(Math.min(1, Math.max(0, (v - low * 0.8) / span)), Math.min(0.92, gamma)));
  for (let i = 0; i < data.length; i += 4) { data[i] = table[data[i]!]!; data[i + 1] = table[data[i + 1]!]!; data[i + 2] = table[data[i + 2]!]!; }
  pen.putImageData(dots, 0, 0);
  return canvas;
}

/** A poster in its place on the page, as wide as it is seen. */
function Seen({ poster, wide, label }: { poster: Drawn; wide: number; label?: string }) {
  const box = useRef<HTMLCanvasElement>(null);
  const [across, down] = POSTER_SHAPES[poster.shape];
  useEffect(() => {
    const canvas = box.current;
    if (!canvas) return;
    canvas.width = wide; canvas.height = Math.round((wide * down) / across);
    drawPoster(canvas.getContext('2d')!, poster, canvas.width, canvas.height);
  }, [poster, wide, across, down]);
  return <canvas ref={box} style={{ aspectRatio: `${across} / ${down}` }} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} />;
}

/** "Roxi te hace la imagen" (docs/roxi/POSTER.md). */
export function PosterMaker({ words, locale, coin, coins }: { words: Omit<PosterWords, 'chat' | 'door'>; locale: string; /** Theirs, if they are a member. */ coin: string | null; /** The coin of each time zone, for whoever is not. */ coins: Readonly<Record<string, string>> }) {
  const { page, trouble } = words;
  const [awake, setAwake] = useState(false);
  const [money, setMoney] = useState(coin ?? POSTER_COIN);
  const [kind, setKind] = useState<PosterKind>('sell');
  const [title, setTitle] = useState('');
  const [line, setLine] = useState('');
  const [price, setPrice] = useState('');
  const [list, setList] = useState('');
  const [foot, setFoot] = useState('');
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const [light, setLight] = useState(false);
  const [focus, setFocus] = useState(0.5);
  const [chosen, setChosen] = useState<Layout | null>(null);
  const [color, setColor] = useState<PaletteName | null>(null);
  const [shape, setShape] = useState<PosterShape>('status');
  const [credit, setCredit] = useState(true);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const titleBox = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const begin = (begun: Begun | null) => { if (!begun) return; setKind(begun.kind); setTitle(begun.title); setLine(begun.line ?? ''); setPrice(begun.price ?? ''); };
    begin(readPoster(location.hash) ?? takeText());
    // Read once: what they asked for does not stay in the address.
    if (location.hash) history.replaceState(null, '', location.pathname);
    if (!coin) setMoney(coins[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? POSTER_COIN);
    // A canvas does not wait for a typeface: it draws with another.
    void Promise.all(FACES.map((face) => document.fonts.load(face, 'Aáñ¿₡').catch(() => undefined))).then(() => setAwake(true));
  }, [coin, coins]);

  const layout = chosen ?? BEGINS[kind][0];
  const palette = color ?? BEGINS[kind][1];
  const asks = ASKS[kind];
  const lit = useMemo(() => (photo && light ? brighter(photo) : photo), [photo, light]);
  const inCoin = useMemo(() => (value: string): string => (AMOUNT.test(value) ? formatLocalPrice(Math.round(Number(value.replaceAll(',', '')) * 100), money, locale) : value), [money, locale]);
  const poster = useMemo<Drawn>(() => {
    const { example } = words.kinds[kind];
    const has = (what: (typeof asks)[number]) => asks.includes(what);
    const rows: Row[] = list.split('\n').map((one) => one.trim()).filter(Boolean).slice(0, POSTER.rows).map((one) => { const [, name, cost] = PRICED.exec(one) ?? []; return name && cost ? { name, price: inCoin(cost) } : { name: one, price: '' }; });
    const written = { title: title.trim(), line: has('line') ? line.trim() : '', price: has('price') ? inCoin(price.trim()) : '', rows: has('rows') ? rows : [], foot: has('foot') ? foot.trim() : '' };
    // Until they write something it is an example. From then on, only what they wrote.
    const empty = !written.title && !written.line && !written.price && !written.rows.length && !written.foot;
    const what = empty ? { title: example.title, line: example.line, price: typeof example.price === 'number' ? inCoin(String(example.price)) : example.price, rows: example.rows.map(([name, cost]) => ({ name, price: inCoin(String(cost)) })), foot: example.foot } : { ...written, title: written.title || '…' };
    return { ...what, layout, palette: PALETTES[palette], shape, credit: credit ? words.credit : '', photo: lit, focus };
  }, [words, kind, asks, title, line, price, list, foot, layout, palette, shape, credit, lit, focus, inCoin]);
  // The little ones wait: a slow telephone writes first and draws them after.
  const later = useDeferredValue(poster);
  const little = useMemo(() => LAYOUTS.map((one) => ({ ...later, layout: one, shape: 'post' as const })), [later]);

  const file = async (): Promise<File> => {
    const [width, height] = POSTER_SHAPES[shape];
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    drawPoster(canvas.getContext('2d')!, poster, width, height);
    const picture = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.93));
    if (!picture) throw new Error('no picture');
    const name = title.trim().normalize('NFD').replace(ACCENTS, '').toLowerCase().replace(NOT_IN_A_FILE, '-').slice(0, 40) || 'roxi';
    if (shape !== 'page') return new File([picture], `${name}.jpg`, { type: 'image/jpeg' });
    const { pdfOf } = await import('@/ui/roxi/letter/pdf');
    return new File([pdfOf([{ jpeg: new Uint8Array(await picture.arrayBuffer()), width, height }]) as BlobPart], `${name}.pdf`, { type: 'application/pdf' });
  };
  const take = async (share: boolean) => {
    if (!title.trim()) { setSaid(trouble.title); titleBox.current?.focus(); return; }
    setSaid(null); setBusy(true);
    try {
      const made = await file();
      if (share && navigator.canShare?.({ files: [made] })) {
        await navigator.share({ files: [made] }).catch((error: unknown) => { if (!(error instanceof DOMException && error.name === 'AbortError')) throw error; });
      } else {
        const url = URL.createObjectURL(made);
        Object.assign(document.createElement('a'), { href: url, download: made.name }).click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        setSaid(page.saved);
      }
    } catch { setSaid(trouble.failed); } finally { setBusy(false); }
  };

  const { example } = words.kinds[kind];
  const read = [poster.title, poster.line, poster.price, ...poster.rows.map(({ name, price: cost }) => `${name} ${cost}`.trim()), poster.foot].filter(Boolean).join('. ');
  const box = (key: 'line' | 'price' | 'foot') => {
    const [value, set, hint] = { line: [line, setLine, example.line], price: [price, setPrice, typeof example.price === 'number' ? inCoin(String(example.price)) : example.price], foot: [foot, setFoot, example.foot] }[key] as [string, (value: string) => void, string];
    return <label key={key} className="po-field"><b>{page[key]}</b><input type="text" value={value} maxLength={POSTER[key]} placeholder={hint} autoComplete="off" enterKeyHint="done" onChange={(event) => { set(event.target.value); setSaid(null); }} /></label>;
  };
  return (
    <div className="po" data-awake={awake || undefined}>
      <header><h1>{page.h1}</h1><p>{page.lead}</p></header>
      <div className="po-seen" data-shape={shape}>{awake ? <Seen poster={poster} wide={POSTER_SHAPES[shape][0] * (shape === 'page' ? 0.6 : 1)} label={page.seen.replace('{text}', read)} /> : <span className="po-wait" style={{ aspectRatio: `${POSTER_SHAPES[shape][0]} / ${POSTER_SHAPES[shape][1]}` }} />}</div>
      <form className="po-form" onSubmit={(event) => { event.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}>
        <fieldset><legend>{page.kind}</legend><div className="po-chips">{POSTER_KINDS.map((one) => <label key={one}><input type="radio" name="kind" checked={kind === one} onChange={() => setKind(one)} /><span>{words.kinds[one].button}</span></label>)}</div></fieldset>
        <label className="po-field"><b>{page.titleLabel}</b><input ref={titleBox} type="text" className="is-big" value={title} maxLength={POSTER.title} placeholder={example.title} autoComplete="off" enterKeyHint="done" onChange={(event) => { setTitle(event.target.value); setSaid(null); }} /></label>
        {asks.map((key) => (key === 'rows'
          ? <label key={key} className="po-field"><b>{page.rows}</b><small id="po-rows">{page.rowsHint}</small><textarea rows={5} value={list} maxLength={POSTER.rows * POSTER.row} aria-describedby="po-rows" placeholder={example.rows.map(([name, cost]) => `${name} ${cost}`).join('\n')} onChange={(event) => { setList(event.target.value); setSaid(null); }} /></label>
          : box(key)))}
        <section className="po-photo" aria-label={page.photo}>
          <div><b>{page.photo}</b><small>{page.photoHint}</small></div>
          <p className="po-do"><label className="po-file"><input type="file" accept="image/*" onChange={async (event) => { const picked = event.target.files?.[0]; event.target.value = ''; if (!picked) return; const next = await photoFrom(picked); if (!next) return setSaid(trouble.photo); setPhoto(next); setFocus(0.5); setSaid(null); }} /><span>{photo ? page.change : page.choose}</span></label>{photo ? <button type="button" onClick={() => { setPhoto(null); setLight(false); }}>{page.remove}</button> : null}</p>
          {photo ? <><label className="po-tick"><input type="checkbox" checked={light} onChange={(event) => setLight(event.target.checked)} /><span>{page.light}</span></label><label className="po-move"><span>{page.move}</span><input type="range" min={0} max={1} step={0.02} value={focus} onChange={(event) => setFocus(Number(event.target.value))} /></label></> : null}
        </section>
        <fieldset><legend>{page.layout}</legend><div className="po-looks">{LAYOUTS.map((one, i) => <label key={one}><input type="radio" name="layout" checked={layout === one} onChange={() => setChosen(one)} /><span>{awake ? <Seen poster={little[i]!} wide={270} /> : <i />}<em>{words.layouts[one]}</em></span></label>)}</div></fieldset>
        <fieldset><legend>{page.palette}</legend><div className="po-colors">{PALETTE_NAMES.map((one) => { const { ground, accent, ink } = PALETTES[one]; return <label key={one}><input type="radio" name="palette" checked={palette === one} aria-label={words.palettes[one]} onChange={() => setColor(one)} /><span title={words.palettes[one]} style={{ background: `linear-gradient(${ground} 0 58%, ${accent} 58%)`, color: ink }} /></label>; })}</div></fieldset>
        <fieldset><legend>{page.shape}</legend><div className="po-shapes">{(Object.keys(POSTER_SHAPES) as PosterShape[]).map((one) => <label key={one}><input type="radio" name="shape" checked={shape === one} onChange={() => setShape(one)} /><span><b>{words.shapes[one].button}</b><small>{words.shapes[one].hint}{one === 'page' && shape === 'page' ? ` ${page.ink}` : ''}</small></span></label>)}</div></fieldset>
        <label className="po-tick"><input type="checkbox" checked={credit} onChange={(event) => setCredit(event.target.checked)} /><span>{page.creditLabel}</span></label>
        {said ? <p className="po-said" role={said === page.saved ? 'status' : 'alert'}>{said}</p> : null}
        <p className="po-do po-take"><button type="button" className="is-main" disabled={busy} onClick={() => void take(true)}>{page.send}</button><button type="button" disabled={busy} onClick={() => void take(false)}>{shape === 'page' ? page.savePdf : page.save}</button></p>
        <p className="po-small">{page.private}</p>
      </form>
    </div>
  );
}
