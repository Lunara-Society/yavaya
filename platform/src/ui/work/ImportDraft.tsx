'use client';

import { useRef, useState } from 'react';
import { blankOffer, readCv, readOffer } from './imports';
import { cvText } from './files';

type Props = { kind?: string; labels: Record<string,string> };
export function ImportDraft({ kind, labels: w }: Props) {
  const anchor = useRef<HTMLDetailsElement>(null);
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<Record<string,string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, say] = useState('');
  const failed = () => say(w.failed!);
  async function load(file: File) {
    setBusy(true); setText(''); setPreview(null); say('');
    try {
      if (kind) {
        if (file.size > 65536) throw Error();
        setPreview(readOffer(await file.text(), kind));
      } else {
        const value = await cvText(file);
        if (!value.trim()) throw Error();
        setText(value);
      }
    } catch { failed(); } finally { setBusy(false); }
  }
  function fill() {
    const form = anchor.current?.closest('form');
    if (!form || !preview) return;
    let count = 0;
    for (const [name, value] of Object.entries(preview)) {
      const el = form.elements.namedItem(name);
      if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) continue;
      if (!kind && (el.value.trim() || !value.trim())) continue;
      el.value = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      count++;
    }
    if (kind) {
      const promise = form.elements.namedItem('noFeePromise');
      if (promise instanceof HTMLInputElement) promise.checked = false;
    }
    say(w.done!.replace('{count}',String(count)));
    setPreview(null); setText('');
  }
  return <details ref={anchor} className="wk-import">
    <summary>{w.title}</summary>
    <p className="hint">{w.help}</p>
    {kind && <a download="Yavaya.json" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify({...blankOffer,kind},null,2))}>{w.template}</a>}
    <input type="file" aria-label={w.title} accept={kind ? '.json' : '.txt,.docx,.pdf'} disabled={busy}
      onChange={e => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) void load(f); }} />
    {!kind && !preview && <>
      <label>{w.paste}<textarea disabled={busy} maxLength={60000} value={text} onChange={e => { setText(e.target.value); say(''); }} /></label>
      <button type="button" disabled={busy || !text.trim()} className="btn btn-line" onClick={() => { setPreview(readCv(text)); say(''); }}>{w.review}</button>
    </>}
    {preview && <>
      {!kind && <p>{w.preview}</p>}
      {Object.entries(preview).map(([key,v]) => kind ? <p key={key}><strong>{key === 'title' ? w.offerTitle : w[key]}</strong> {v}</p> :
        <label key={key}>{w[key]}<textarea value={v} onChange={e => setPreview({...preview,[key]:e.target.value})} /></label>)}
      <button type="button" className="btn btn-line" onClick={fill}>{w.use}</button>
    </>}
    <p role="status">{busy ? w.busy : message}</p>
  </details>;
}
