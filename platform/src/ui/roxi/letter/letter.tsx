'use client';

import dynamic from 'next/dynamic';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Locale } from '@/i18n/config';
import { labelOf, type LettersContent } from '@/i18n/letters/type';
import { ABOUT_ME, CURRENCIES, CURRENCY_OF, EVERY, FIELDS, INTEREST, isOptional, MOST_ITEMS, shapeOf, type FieldKey, type Given, type Item, type LetterKind } from '@/server/domains/roxi/letters/kinds';
import { letterText, writeLetter } from '@/server/domains/roxi/letters/write';
import { PAGE, paint, type Signature } from './paint';
import { usePaper } from './use-paper';

/**
 * One of Roxi's papers: what is missing on one side, the paper filling itself
 * in on the other. Everything happens on the person's own telephone. Nothing
 * they write is sent, and only their name, place and telephone are kept there,
 * if they say so.
 */
/** Only for whoever signs. */
const SignaturePad = dynamic(() => import('./signature-pad').then((pad) => pad.SignaturePad), { ssr: false });

type Text = Exclude<FieldKey, 'items'>;
type Values = Partial<Record<Text, string>>;
const KEPT = 'yv.cartas.yo';
const NO_ITEM: Item = { what: '', many: '1', each: '' };

const today = (): string => { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10); };
function kept(): Values {
  try {
    const read = JSON.parse(localStorage.getItem(KEPT) ?? 'null') as unknown;
    return read && typeof read === 'object' ? Object.fromEntries(ABOUT_ME.flatMap((key) => (typeof (read as Values)[key] === 'string' ? [[key, (read as Values)[key]]] : []))) : {};
  } catch {
    return {};
  }
}
/** What Roxi already filled in comes after the # of the address, which is never sent to any server, and leaves the address at once. */
function fromAddress(kind: LetterKind): { values: Values; items: Item[] } {
  const said = new URLSearchParams(window.location.hash.slice(1));
  const values: Values = {};
  let items: Item[] = [];
  FIELDS[kind].ask.forEach((key) => {
    const value = said.get(key);
    if (value === null) return;
    if (key !== 'items') { values[key] = value.slice(0, 900); return; }
    try {
      const read = JSON.parse(value) as unknown;
      if (Array.isArray(read)) items = read.slice(0, MOST_ITEMS).map((one: Partial<Item>) => ({ what: String(one?.what ?? ''), many: String(one?.many ?? '1'), each: String(one?.each ?? '') }));
    } catch { /* A broken address is an empty paper. */ }
  });
  if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  return { values, items };
}

export type LetterProps = { kind: LetterKind; country?: string };
export function Letter({ kind, country, locale, words }: LetterProps & { locale: Locale; words: LettersContent }) {
  const { ui } = words;
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>({ every: 'month', interest: 'none' });
  const [items, setItems] = useState<Item[]>([NO_ITEM]);
  const [remember, setRemember] = useState(false);
  const [signatures, setSignatures] = useState<Array<Signature | undefined>>([]);
  const [signing, setSigning] = useState<number | null>(null);
  const [state, setState] = useState<'' | 'making' | 'failed' | 'copied'>('');

  useEffect(() => {
    const [mine, said] = [kept(), fromAddress(kind)];
    // On a slow telephone people write before the page has woken up. What is already in the boxes is theirs.
    const early = Object.fromEntries([...(form.current?.elements ?? [])].flatMap((box) => ((box instanceof HTMLInputElement && box.type !== 'checkbox') || box instanceof HTMLTextAreaElement || box instanceof HTMLSelectElement) && box.name && box.value ? [[box.name, box.value]] : []));
    const region = country ?? (new Intl.Locale(navigator.language).region ?? '').toLowerCase();
    setRemember(Object.keys(mine).length > 0);
    setValues((before) => ({ ...before, date: today(), ...(CURRENCY_OF[region] ? { currency: CURRENCY_OF[region] } : {}), ...mine, ...said.values, ...early }));
    if (said.items.length) setItems(said.items);
  }, [kind, country]);
  useEffect(() => {
    if (!remember) return;
    const mine = Object.fromEntries(ABOUT_ME.flatMap((key) => (values[key]?.trim() ? [[key, values[key]!.trim()]] : [])));
    // A telephone that keeps nothing (private window) still writes papers.
    try { if (Object.keys(mine).length) localStorage.setItem(KEPT, JSON.stringify({ ...kept(), ...mine })); } catch { /* Not kept. */ }
  }, [remember, values]);

  const given: Given = useMemo(() => ({ ...values, items }), [values, items]);
  const { sheet } = useMemo(() => writeLetter(kind, given, locale, words), [kind, given, locale, words]);
  const { box, pages } = usePaper(sheet, signatures, ui.page);
  const title = words.kinds[kind].title;
  // Whoever only receives it signs on paper.
  const signers = sheet.centred ? [] : sheet.signs.map(({ name }, i) => ({ name: name.replace(/_+/g, '').trim(), i })).filter(({ i }) => i === 0 || kind === 'debt_deal' || kind === 'authorise');

  const set = (key: Text, value: string) => { setState(''); setValues((before) => ({ ...before, [key]: value })); };
  const setItem = (at: number, change: Partial<Item>) => { setState(''); setItems((before) => before.map((item, i) => (i === at ? { ...item, ...change } : item))); };

  async function file(): Promise<File> {
    const { pdfOf } = await import('./pdf');
    const pictures = await Promise.all(pages.map(async (page) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: PAGE.width, height: PAGE.height });
      paint(canvas.getContext('2d')!, page, signatures, 1);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.92));
      if (!blob) throw new Error('no picture');
      return { jpeg: new Uint8Array(await blob.arrayBuffer()), width: PAGE.width, height: PAGE.height };
    }));
    return new File([pdfOf(pictures) as BlobPart], `${ui.file(title)}.pdf`, { type: 'application/pdf' });
  }
  async function send(share: boolean) {
    setState('making');
    try {
      const pdf = await file();
      if (share && navigator.canShare?.({ files: [pdf] })) {
        await navigator.share({ files: [pdf], title }).catch((error: unknown) => { if (!(error instanceof DOMException && error.name === 'AbortError')) throw error; });
      } else {
        const url = URL.createObjectURL(pdf);
        Object.assign(document.createElement('a'), { href: url, download: pdf.name }).click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
      setState('');
    } catch {
      setState('failed');
    }
  }

  const field = (key: FieldKey) => {
    if (key === 'items') {
      return (
        <fieldset key={key} className="lt-items">
          <legend>{labelOf(words, kind, key).label}</legend>
          {items.map((item, i) => (
            <div key={i} className="lt-item">
              <label className="is-wide"><span>{ui.itemWhat}</span><input value={item.what} maxLength={160} onChange={(event) => setItem(i, { what: event.target.value })} /></label>
              <label><span>{ui.itemMany}</span><input value={item.many} inputMode="decimal" maxLength={12} onChange={(event) => setItem(i, { many: event.target.value })} /></label>
              <label><span>{ui.itemEach}</span><input value={item.each} inputMode="decimal" maxLength={16} onChange={(event) => setItem(i, { each: event.target.value })} /></label>
              {items.length > 1 ? <button type="button" className="lt-quiet" onClick={() => setItems((before) => before.filter((_, at) => at !== i))}>{ui.removeItem}</button> : null}
            </div>
          ))}
          {items.length < MOST_ITEMS ? <button type="button" className="lt-quiet" onClick={() => setItems((before) => [...before, NO_ITEM])}>{ui.addItem}</button> : null}
        </fieldset>
      );
    }
    const shape = shapeOf(kind, key);
    const { label, hint } = labelOf(words, kind, key);
    const shared = { id: `${id}-${key}`, name: key, value: values[key] ?? '' };
    const options = shape === 'currency' ? [['', ui.choose] as const, ...CURRENCIES.map((code) => [code, words.currencies[code]] as const)] : shape === 'every' ? EVERY.map((code) => [code, words.every[code]] as const) : shape === 'interest' ? INTEREST.map((code) => [code, words.interest[code]] as const) : null;
    const change = (event: { target: { value: string } }) => set(key, event.target.value);
    return (
      <p key={key} className={`gc-field lt-field is-${shape}`}>
        <label htmlFor={shared.id}>{label}{isOptional(kind, key) ? <small> {ui.optional}</small> : null}</label>
        {options ? <select {...shared} onChange={change}>{options.map(([value, says]) => <option key={value} value={value}>{says}</option>)}</select>
          : shape === 'long' ? <textarea {...shared} rows={3} maxLength={900} placeholder={hint} onChange={change} />
          : shape === 'date' || shape === 'time' ? <input {...shared} type={shape} onChange={change} />
          : <input {...shared} type={shape === 'phone' ? 'tel' : 'text'} inputMode={shape === 'amount' ? 'decimal' : shape === 'whole' ? 'numeric' : undefined} autoComplete={key === 'me' ? 'name' : key === 'phone' ? 'tel' : 'off'} maxLength={160} placeholder={hint} onChange={change} />}
      </p>
    );
  };

  return (
    <div className="lt">
      <form ref={form} className="lt-ask" onSubmit={(event) => event.preventDefault()} noValidate>
        {FIELDS[kind].ask.map(field)}
        <label className="lt-keep">
          <input type="checkbox" checked={remember} onChange={(event) => { setRemember(event.target.checked); if (!event.target.checked) try { localStorage.removeItem(KEPT); } catch { /* Nothing was kept. */ } }} />
          <span>{ui.remember}</span>
        </label>
        <p className="gc-private">{ui.private}</p>
      </form>

      <section className="lt-side" aria-label={ui.preview}>
        <div ref={box} className="lt-paper" role="img" aria-label={letterText(sheet)}>
          {(pages.length ? pages : [0]).map((_, i) => <canvas key={i} width={PAGE.width / 4} height={PAGE.height / 4} aria-hidden="true" />)}
        </div>
        <div className="lt-row">
          {signers.map(({ name, i }) => <button key={i} type="button" className="lt-line" onClick={() => setSigning(i)}>{ui.sign}{signers.length > 1 && name ? `: ${name}` : ''}</button>)}
        </div>
        <div className="lt-row">
          <button type="button" className="rx-cta" disabled={state === 'making'} onClick={() => void send(true)}>{state === 'making' ? ui.making : ui.send}</button>
          <button type="button" className="lt-line" disabled={state === 'making'} onClick={() => void send(false)}>{ui.save}</button>
          <button type="button" className="lt-quiet" onClick={() => void navigator.clipboard?.writeText(letterText(sheet)).then(() => setState('copied'), () => undefined)}>{state === 'copied' ? ui.copied : ui.copy}</button>
        </div>
        {state === 'failed' ? <p className="lt-note" role="alert">{ui.failed}</p> : null}
        {signers.length ? <p className="lt-note">{ui.finger}</p> : null}
        {sheet.signs.some(({ under }) => under.some((line) => /n\.º|no\./.test(line))) ? <p className="lt-note">{ui.idByHand}</p> : null}
        {kind === 'authorise' ? <p className="lt-note">{ui.notary}</p> : null}
      </section>
      {signing !== null ? <SignaturePad name={signers.find(({ i }) => i === signing)?.name ?? ''} says={ui} onDone={(signature) => setSignatures((before) => { const next = [...before]; next[signing] = signature; return next; })} onClose={() => setSigning(null)} /> : null}
    </div>
  );
}
