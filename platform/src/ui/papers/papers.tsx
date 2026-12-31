'use client';

import { useEffect, useRef, useState } from 'react';
import { PAPERS, PAPER_SIZES, type PaperSize } from '@/config/papers';
import type { PapersWords } from '@/i18n/papers';
import { breathe, finished, open, preview, type Choices, type Page } from './canvas';
import { CornerBox } from './corners';
import { LOOKS, WHOLE } from './scan';

/** "cedula-y-recibo" for the name of a file. Matches " " and "ñ"; rejects "a" and "7". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5Ea-z0-9%5D%2B */
const NOT_IN_A_FILE = /[^a-z0-9]+/g;
/** The accents, once they are apart from their letters. Matches the one of "í"; rejects "i". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5Cp%7BM%7D */
const ACCENTS = /\p{M}/gu;
const MEGA = 1_048_576;
const fill = (text: string, values: Record<string, string | number>): string => Object.entries(values).reduce((said, [name, value]) => said.replaceAll(`{${name}}`, String(value)), text);

/** A sheet as it will be. */
function Seen({ page, label }: { page: Page; label: string }) {
  const box = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const from = preview(page);
    const to = box.current;
    if (!to) return;
    to.width = from.width; to.height = from.height;
    to.getContext('2d')!.drawImage(from, 0, 0);
  }, [page]);
  return <canvas ref={box} role="img" aria-label={label} />;
}

/** "Tus papeles en un PDF" (docs/roxi/PAPERS.md). */
export function PapersMaker({ words }: { words: Omit<PapersWords, 'chat'> }) {
  const { page: say, looks, sizes, trouble } = words;
  const [pages, setPages] = useState<readonly Page[]>([]);
  const [fixing, setFixing] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [size, setSize] = useState<PaperSize>('good');
  const [together, setTogether] = useState(true);
  const [busy, setBusy] = useState('');
  const [said, setSaid] = useState<{ text: string; wrong: boolean } | null>(null);
  const editor = useRef<HTMLElement>(null);
  const list = useRef<HTMLElement>(null);
  const one = pages.find(({ id }) => id === fixing) ?? null;

  // Closed by mistake, everything would be lost: nothing of it is anywhere else.
  useEffect(() => {
    if (!pages.length) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [pages.length]);
  useEffect(() => { if (fixing !== null) editor.current?.scrollIntoView({ block: 'start' }); }, [fixing]);

  const add = async (files: readonly File[]) => {
    if (!files.length) return;
    setBusy(say.working); setSaid(null);
    const first = pages.length === 0;
    let room = PAPERS.pages - pages.length;
    let unsure: number | null = null;
    for (const file of files) {
      if (room <= 0) { setSaid({ text: fill(trouble.full, { n: PAPERS.pages }), wrong: true }); break; }
      await breathe();
      try {
        const next = await open(file);
        room -= 1;
        setPages((all) => [...all, next]);
        if (!next.found) unsure ??= next.id;
      } catch { setSaid({ text: trouble.photo, wrong: true }); }
    }
    setBusy('');
    // Where the paper is not clear, it is theirs to say.
    if (unsure !== null) setFixing(unsure); else if (first) list.current?.scrollIntoView({ block: 'start' });
  };
  const change = (id: number, more: Partial<Choices>) => { setPages((all) => all.map((page) => (page.id === id ? { ...page, ...more } : page))); setSaid(null); };
  const move = (from: number, to: number) => setPages((all) => { const next = [...all]; const [taken] = next.splice(from, 1); next.splice(to, 0, taken!); return next; });

  const take = async (share: boolean) => {
    setSaid(null);
    try {
      const made = [];
      for (const [i, page] of pages.entries()) { setBusy(fill(say.making, { n: i + 1, all: pages.length })); await breathe(); made.push(await finished(page, size)); }
      const [{ pdfOfSheets }, { sheetsOf }] = await Promise.all([import('@/ui/roxi/letter/pdf'), import('./sheets')]);
      const title = name.trim().normalize('NFD').replace(ACCENTS, '').toLowerCase().replace(NOT_IN_A_FILE, '-').slice(0, PAPERS.name) || 'papeles';
      const file = new File([pdfOfSheets(sheetsOf(made, together)) as BlobPart], `${title}.pdf`, { type: 'application/pdf' });
      if (share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch((error: unknown) => { if (!(error instanceof DOMException && error.name === 'AbortError')) throw error; });
      } else {
        const url = URL.createObjectURL(file);
        Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        setSaid({ text: fill(say.saved, { n: file.name, size: file.size >= MEGA ? `${(file.size / MEGA).toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB` }), wrong: false });
      }
    } catch { setSaid({ text: trouble.failed, wrong: true }); } finally { setBusy(''); }
  };

  const doors = (first: boolean) => (
    <p className="pa-do">
      {([['take', true], ['choose', false]] as const).map(([key, camera]) => (
        <label key={key} className={`pa-file${first && camera ? ' is-main' : ''}`}><input type="file" accept="image/*" disabled={Boolean(busy)} {...(camera ? { capture: 'environment' as const } : { multiple: true })} onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ''; void add(files); }} /><span>{say[key]}</span></label>
      ))}
    </p>
  );
  const cards = pages.filter(({ card }) => card).length;
  return (
    <div className="pa">
      <header><h1>{say.h1}</h1><p>{say.lead}</p></header>
      {pages.length ? null : <Before label={say.before} />}
      {pages.length ? null : doors(true)}
      <p className="pa-busy" role="status">{busy}</p>

      {pages.length ? (
        <section className="pa-list" ref={list}>
          <h2>{say.pages}</h2>
          <ol>{pages.map((page, i) => (
            <li key={page.id} data-now={page.id === fixing || undefined}>
              <button type="button" className="pa-sheet" onClick={() => setFixing(page.id)}><Seen page={page} label={fill(say.pageOf, { n: i + 1, all: pages.length })} /><b>{i + 1}</b><span>{say.fix}</span></button>
              <p><button type="button" aria-label={`${say.back}: ${i + 1}`} disabled={i === 0} onClick={() => move(i, i - 1)}><Arrow /></button><button type="button" aria-label={`${say.forward}: ${i + 1}`} disabled={i === pages.length - 1} onClick={() => move(i, i + 1)}><Arrow on /></button><button type="button" className="is-quiet" onClick={() => { setPages((all) => all.filter(({ id }) => id !== page.id)); if (fixing === page.id) setFixing(null); }}>{say.remove}</button></p>
            </li>
          ))}</ol>
          <h3>{say.more}</h3>{doors(false)}
        </section>
      ) : null}

      {one ? (
        <section className="pa-fix" ref={editor} aria-label={say.corners}>
          <h2>{say.corners}</h2><p>{say.cornersHint}</p>
          <CornerBox page={one} words={say} onChange={(corners) => change(one.id, { corners })} />
          <p className="pa-do"><button type="button" onClick={() => change(one.id, { corners: WHOLE(1, 1) })}>{say.whole}</button><button type="button" onClick={() => change(one.id, { turns: (one.turns + 1) % 4 })}>{say.turn}</button></p>
          <fieldset><legend>{say.look}</legend>{LOOKS.map((look) => <label key={look}><input type="radio" name="look" checked={one.look === look} onChange={() => change(one.id, { look })} /><span><Seen page={{ ...one, look }} label="" /><b>{looks[look].button}</b><small>{looks[look].hint}</small></span></label>)}</fieldset>
          <label className="pa-tick"><input type="checkbox" checked={one.card} onChange={(event) => change(one.id, event.target.checked ? { card: true, look: 'photo' } : { card: false })} /><span><b>{say.isCard}</b></span></label>
          <p className="pa-do"><button type="button" className="is-main" onClick={() => { setFixing(null); list.current?.scrollIntoView({ block: 'start' }); }}>{say.done}</button></p>
        </section>
      ) : null}

      {pages.length && !one ? (
        <section className="pa-make">
          {cards > 1 ? <label className="pa-tick"><input type="checkbox" checked={together} onChange={(event) => setTogether(event.target.checked)} /><span><b>{say.together}</b><small>{say.togetherHint}</small></span></label> : null}
          <fieldset><legend>{say.size}</legend>{(Object.keys(PAPER_SIZES) as PaperSize[]).map((key) => <label key={key}><input type="radio" name="size" checked={size === key} onChange={() => setSize(key)} /><span><b>{sizes[key].button}</b><small>{sizes[key].hint}</small></span></label>)}</fieldset>
          <label className="pa-name"><b>{say.name}</b><input type="text" value={name} maxLength={PAPERS.name} placeholder={say.nameHint} autoComplete="off" enterKeyHint="done" onChange={(event) => setName(event.target.value)} /></label>
          <p className="pa-do pa-take"><button type="button" className="is-main" disabled={Boolean(busy)} onClick={() => void take(true)}>{say.send}</button><button type="button" disabled={Boolean(busy)} onClick={() => void take(false)}>{say.save}</button></p>
          {busy ? <p role="status">{busy}</p> : null}
        </section>
      ) : null}
      {said ? <p className="pa-said" role={said.wrong ? 'alert' : 'status'}>{said.text}</p> : null}
      <p className="pa-small">{say.private} {say.official}</p>
    </div>
  );
}

const Arrow = ({ on = false }: { on?: boolean }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={on ? 'M5 12h14m-6-6 6 6-6 6' : 'M19 12H5m6-6-6 6 6 6'} /></svg>;

/** The same sheet twice: as the photo has it, and as it comes out. */
function Before({ label }: { label: string }) {
  const text = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={i} d={`M16 ${36 + i * 11}h${i % 4 === 3 ? 38 : 68}`} />);
  return (
    <svg className="pa-before" viewBox="0 0 400 210" role="img" aria-label={label}>
      <path className="pa-table" d="M0 0h200v210H0z" /><path className="pa-wood" d="M0 40h200M0 88h200M0 141h200M0 188h200" />
      <g transform="matrix(.93 .2 -.24 1 62 16)"><path className="pa-cast" d="M4 5h100v134H4z" /><path className="pa-old" d="M0 0h100v134H0z" /><g className="pa-ink"><path className="pa-title" d="M16 20h46" />{text}</g></g>
      <path className="pa-hand" d="M0 210C16 150 62 118 112 128c36 8 62 44 70 82z" />
      <path className="pa-white" d="M200 0h200v210H200z" />
      <g transform="translate(248 30) scale(1.08)"><path className="pa-new" d="M0 0h100v134H0z" /><g className="pa-ink is-new"><path className="pa-title" d="M16 20h46" />{text}</g></g>
      <path className="pa-way" d="M182 105h30m-11-11 11 11-11 11" />
    </svg>
  );
}
