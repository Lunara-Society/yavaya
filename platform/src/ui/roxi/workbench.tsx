'use client';
import { useRef, useState, type FormEvent } from 'react';
import type { WorkflowWords } from '@/i18n/workflows';
import { documentRtf, type DocumentFields } from '@/lib/roxi-workflows';

const blank = { heading: '', author: '', recipient: '', date: '', body: '' };
function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = name;
  document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
function imageFrom(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { reject(new Error('photo')); return; }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); image.naturalWidth * image.naturalHeight <= 36_000_000 ? resolve(image) : reject(new Error('photo')); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('photo')); };
    image.src = url;
  });
}
function wrapped(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.trim().split(/\s+/u)) {
    const next = line ? line + ' ' + word : word;
    if (ctx.measureText(next).width <= width) { line = next; continue; }
    if (line) { lines.push(line); line = ''; }
    for (const character of word) {
      if (ctx.measureText(line + character).width > width && line) { lines.push(line); line = ''; }
      line += character;
    }
  }
  if (line) lines.push(line);
  return lines;
}
function fit(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, maxHeight: number, start: number, weight: string, color: string) {
  if (!text.trim()) return;
  for (let px = start; px >= 20; px -= 2) {
    ctx.font = `${weight} ${px}px Arial, sans-serif`;
    const lines = wrapped(ctx, text, width);
    const step = Math.round(px * 1.22);
    if (lines.length * step <= maxHeight) {
      ctx.fillStyle = color; ctx.textBaseline = 'top';
      lines.forEach((line, i) => ctx.fillText(line, x, y + step * i));
      return;
    }
  }
  throw new Error('text');
}

export function Workbench({ words }: { words: WorkflowWords }) {
  const [kind, setKind] = useState<'letter' | 'proposal' | 'summary'>('letter');
  const [fields, setFields] = useState(blank);
  const [docReady, setDocReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const version = useRef(0);
  const [mediaReady, setMediaReady] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [error, setError] = useState('');
  const current: DocumentFields = { kind: words[kind], ...fields };
  const set = (key: keyof typeof blank, value: string) => { setFields(old => ({ ...old, [key]: value })); setDocReady(false); };
  function makeDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!Object.values(fields).every(value => value.trim())) return;
    save(new Blob([documentRtf(current, words)], { type: 'application/rtf' }), 'roxi-document.rtf'); setDocReady(true);
  }
  function invalidate() { version.current += 1; setMediaReady(false); setMediaBusy(false); setError(''); }
  async function prepareGraphic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    invalidate();
    const attempt = version.current;
    const form = new FormData(event.currentTarget);
    const headline = String(form.get('headline') || '').trim();
    const subtitle = String(form.get('subtitle') || '').trim();
    const contact = String(form.get('contact') || '').trim();
    if (!headline) { setError(words.required); return; }
    setMediaBusy(true);
    try {
      const file = form.get('photo');
      const image = file instanceof File && file.size ? await imageFrom(file) : null;
      if (version.current !== attempt) return;
      const ctx = canvas.current?.getContext('2d');
      if (!ctx) throw new Error('canvas');
      ctx.fillStyle = '#0c111b'; ctx.fillRect(0, 0, 1080, 1080);
      if (image) {
        const scale = Math.max(1080 / image.naturalWidth, 535 / image.naturalHeight);
        const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1080, 535); ctx.clip();
        ctx.drawImage(image, (1080 - w) / 2, (535 - h) / 2, w, h); ctx.restore();
      } else {
        const bg = ctx.createLinearGradient(0, 0, 1080, 535);
        bg.addColorStop(0, '#17283a'); bg.addColorStop(1, '#0c111b');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 535);
        ctx.strokeStyle = '#a98942'; ctx.lineWidth = 5;
        ctx.strokeRect(64, 64, 952, 407); ctx.strokeRect(88, 88, 904, 359);
        fit(ctx, headline, 135, 147, 810, 270, 100, 'bold', '#f4e7c7');
      }
      ctx.fillStyle = '#c6a65a'; ctx.fillRect(0, 535, 1080, 8);
      fit(ctx, headline, 76, 590, 928, 195, 78, 'bold', '#f4e7c7');
      fit(ctx, subtitle, 76, 793, 928, 115, 48, 'normal', '#fff');
      fit(ctx, contact, 76, 937, 928, 93, 40, 'bold', '#e7c87b');
      setMediaReady(true);
    } catch (err) {
      if (version.current === attempt) setError(err instanceof Error && err.message === 'photo' ? words.photoError : words.generateError);
    } finally { if (version.current === attempt) setMediaBusy(false); }
  }
  function downloadGraphic() {
    const attempt = version.current;
    if (!mediaReady || !canvas.current) return;
    canvas.current.toBlob(blob => {
      if (version.current !== attempt) return;
      if (blob) save(blob, 'roxi-graphic-1080.png'); else setError(words.generateError);
    }, 'image/png');
  }
  return <>
    <section className="rx-section rx-card rw-card" id="document">
      <h2>{words.document}</h2><p>{words.documentLead}</p>
      <form onSubmit={makeDocument} onReset={() => { setFields(blank); setKind('letter'); setDocReady(false); }}>
        <div className="rw-form-grid">
          <label>{words.docType}<select value={kind} onChange={e => { setKind(e.target.value as typeof kind); setDocReady(false); }}>{(['letter','proposal','summary'] as const).map(value => <option key={value} value={value}>{words[value]}</option>)}</select></label>
          <label>{words.date}<input type="date" required value={fields.date} onChange={e => set('date', e.target.value)} /></label>
        </div>
        <label>{words.heading}<input required maxLength={100} value={fields.heading} onChange={e => set('heading', e.target.value)} /></label>
        <div className="rw-form-grid">
          <label>{words.author}<input required maxLength={100} value={fields.author} onChange={e => set('author', e.target.value)} /></label>
          <label>{words.recipient}<input required maxLength={100} value={fields.recipient} onChange={e => set('recipient', e.target.value)} /></label>
        </div>
        <label>{words.body}<textarea required rows={7} maxLength={6000} value={fields.body} onChange={e => set('body', e.target.value)} /></label>
        <div className="rw-preview" aria-label={words.preview}>
          <p>{words[kind]}</p><h3>{fields.heading || words.heading}</h3>
          <p>{words.author}: {fields.author}<br />{words.recipient}: {fields.recipient}<br />{words.date}: {fields.date}</p><p>{fields.body}</p><small>{words.quoteNote}</small>
        </div>
        <div className="rw-actions"><button type="submit" className="rx-cta">{words.downloadDoc}</button><button type="reset" className="rx-line">{words.reset}</button></div>
        {docReady && <p role="status">{words.ready}</p>}
      </form>
    </section>
    <section className="rx-section rx-card rw-card" id="media">
      <h2>{words.media}</h2><p>{words.mediaLead}</p>
      <form onSubmit={prepareGraphic} onChange={invalidate} onReset={invalidate}>
        <label>{words.photo}<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></label>
        <label>{words.headline}<input name="headline" required maxLength={72} /></label>
        <label>{words.subtitle}<input name="subtitle" maxLength={120} /></label>
        <label>{words.contact}<input name="contact" maxLength={70} /></label>
        <div className="rw-actions"><button type="submit" className="rx-cta" disabled={mediaBusy}>{words.generate}</button><button type="reset" className="rx-line">{words.reset}</button></div>
      </form>
      {error && <p role="alert">{error}</p>}
      <canvas ref={canvas} className="rw-canvas" width={1080} height={1080} hidden={!mediaReady} aria-label={words.preview} />
      {mediaReady && <button type="button" className="rx-cta" onClick={downloadGraphic}>{words.downloadImage}</button>}
      <p className="rx-small">{words.mediaHelp}</p>
    </section>
  </>;
}
