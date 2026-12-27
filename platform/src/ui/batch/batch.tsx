'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { BATCH_RULES, BATCH_UNITS, type BatchUnit } from '@/config/batch';
import type { BatchWords } from '@/i18n/batch';
import { put } from '@/i18n/greeting';
import { ShareOnWhatsApp } from '@/ui/site/share-whatsapp';
import { batchAt, numberOf, readBatch } from './link';
import { asMessage, sayAmount, sayBatch } from './say';
import { amountOf, reachOf, sameKind, type Amount, type Batch, type Part } from './sum';

type Written = { text: string; unit: BatchUnit };
type Row = { key: number; name: string; use: Written; have: Written };
const UNITS = Object.keys(BATCH_UNITS) as BatchUnit[];
const KINDS = ['weight', 'liquid', 'count'] as const;
const written = (amount: Amount | undefined, unit: BatchUnit): Written => ({ text: amount ? String(amount.value) : '', unit: amount?.unit ?? unit });
const rowsOf = (parts: readonly Part[]): Row[] => parts.map(({ name, use, have }, key) => ({ key, name, use: written(use, 'lb'), have: written(have, use.unit) }));
/** The numbers of the example. The names are in the words of each language. */
const FIRST: readonly Omit<Part, 'name'>[] = [
  { use: { value: 10, unit: 'lb' }, have: { value: 25, unit: 'lb' } }, { use: { value: 5, unit: 'lb' }, have: { value: 8, unit: 'lb' } }, { use: { value: 40, unit: 'one' }, have: { value: 100, unit: 'one' } },
];
const amountIn = ({ text, unit }: Written): Amount | null => { const value = numberOf(text); return Number.isNaN(value) ? null : { value, unit }; };

function Measure({ label, value, units, words, onChange }: { label: string; value: Written; units: readonly BatchUnit[]; words: BatchWords; onChange: (next: Written) => void }) {
  const id = useId();
  return (
    <div className="bt-measure"><label htmlFor={id}>{label}</label>
      <div><input id={id} inputMode="decimal" autoComplete="off" value={value.text} onChange={(event) => onChange({ ...value, text: event.target.value })} />
        <select aria-label={`${label}: ${words.page.unit}`} value={value.unit} onChange={(event) => onChange({ ...value, unit: event.target.value as BatchUnit })}>
          {KINDS.map((kind) => { const ours = units.filter((unit) => BATCH_UNITS[unit].of === kind); return ours.length ? <optgroup key={kind} label={words.kinds[kind]}>{ours.map((unit) => <option key={unit} value={unit}>{words.units[unit][1]}</option>)}</optgroup> : null; })}
        </select></div>
    </div>
  );
}

/** "¿Para cuántos me alcanza?" (docs/BATCH.md). Worked out here, on the telephone, at each letter. */
export function BatchPage({ words, locale, address }: { words: BatchWords; locale: string; /** Of the site, for the link that they send. */ address: string }) {
  const { page, first_batch: first } = words;
  const id = useId();
  const [what, setWhat] = useState(first.what);
  const [makes, setMakes] = useState('20');
  const [want, setWant] = useState('60');
  const [rows, setRows] = useState<Row[]>(() => rowsOf(FIRST.map((part, i) => ({ ...part, name: first.parts[i]! }))));
  /** Until they touch it, the page says that it is an example. */
  const [example, setExample] = useState(true);

  useEffect(() => {
    const batch = readBatch(location.hash);
    if (!batch) return;
    setExample(false); setWhat(batch.what); setMakes(String(batch.makes)); setWant(batch.want ? String(batch.want) : ''); setRows(rowsOf(batch.parts));
  }, []);

  const change = (key: number, next: Partial<Row>) => setRows(rows.map((row) => {
    if (row.key !== key) return row;
    const changed = { ...row, ...next };
    // Cups are not pounds: what there is changes with what it takes.
    return sameKind(changed.use.unit, changed.have.unit) ? changed : { ...changed, have: { ...changed.have, unit: changed.use.unit } };
  }));

  const batch = useMemo((): Batch | null => {
    const parts = rows.flatMap((row): Part[] => { const [use, have] = [amountIn(row.use), amountIn(row.have)]; return use ? [{ name: row.name.trim(), use, ...(have ? { have } : {}) }] : []; });
    const [out, wanted] = [numberOf(makes), numberOf(want)];
    return parts.length && !Number.isNaN(out) ? { what: what.trim(), makes: out, parts, ...(Number.isNaN(wanted) ? {} : { want: Math.ceil(wanted) }) } : null;
  }, [rows, makes, want, what]);
  const said = batch ? sayBatch(batch, words, locale) : null;
  const reach = batch ? reachOf(batch) : null;
  const most = Math.max(1, ...(reach?.each.map(({ alone }) => alone) ?? []));

  return (
    <div className="bt">
      <header><h1>{page.h1}</h1><p>{page.lead}</p>{example ? <p className="bt-example">{page.example}</p> : null}</header>

      <form className="bt-form" onSubmit={(event) => event.preventDefault()} onChange={() => setExample(false)}>
        <div className="bt-field"><label htmlFor={`${id}what`}>{page.what}</label><input id={`${id}what`} autoComplete="off" maxLength={BATCH_RULES.name} value={what} onChange={(event) => setWhat(event.target.value)} /></div>
        <div className="bt-two">
          <div className="bt-field"><label htmlFor={`${id}makes`}>{page.makes}</label><input id={`${id}makes`} inputMode="decimal" autoComplete="off" value={makes} onChange={(event) => setMakes(event.target.value)} /></div>
          <div className="bt-field"><label htmlFor={`${id}want`}>{page.want}</label><input id={`${id}want`} inputMode="numeric" autoComplete="off" value={want} onChange={(event) => setWant(event.target.value)} /></div>
        </div>
        <fieldset><legend>{page.parts}</legend>
          <ul className="bt-rows">
            {rows.map((row) => (
              <li key={row.key}>
                <input aria-label={page.name} placeholder={page.name} autoComplete="off" maxLength={BATCH_RULES.name} value={row.name} onChange={(event) => change(row.key, { name: event.target.value })} />
                <button type="button" aria-label={`${page.remove}${row.name ? ` ${row.name}` : ''}`} disabled={rows.length === 1} onClick={() => { setExample(false); setRows(rows.filter(({ key }) => key !== row.key)); }}>✕</button>
                <Measure label={page.use} value={row.use} units={UNITS} words={words} onChange={(use) => change(row.key, { use })} />
                <Measure label={page.have} value={row.have} units={UNITS.filter((unit) => sameKind(unit, row.use.unit))} words={words} onChange={(have) => change(row.key, { have })} />
              </li>
            ))}
          </ul>
          {rows.length < BATCH_RULES.parts ? <button type="button" className="bt-add" onClick={() => setRows([...rows, { key: Math.max(...rows.map(({ key }) => key)) + 1, name: '', use: { text: '', unit: 'lb' }, have: { text: '', unit: 'lb' } }])}>+ {page.add}</button> : null}
        </fieldset>
      </form>

      <section className="bt-said" aria-live="polite">
        {batch && said ? (
          <>
            {reach ? (
              <>
                <h2>{said.reach}</h2>
                {said.first ? <p>{said.first}</p> : null}
                {/* As the staves of a barrel: the shortest one says how much it holds. */}
                {reach.each.length > 1 ? <ul className="bt-staves">{reach.each.map(({ part, alone, left }, i) => {
                  const over = amountOf(left, (part.have ?? part.use).unit, false);
                  return (
                    <li key={i} data-first={alone === reach.many || undefined}><b>{part.name || page.name}</b><span>{put(page.each, { n: new Intl.NumberFormat(locale).format(alone) })}{over.value > 0 ? `, ${put(over.value > 1 ? page.lefts : page.left, { left: sayAmount(over, '', words, locale) })}` : ''}</span>
                      <i aria-hidden="true"><u style={{ width: `${(alone / most) * 100}%` }} /><s style={{ left: `${(reach.many / most) * 100}%` }} /></i></li>
                  );
                })}</ul> : null}
                {said.unknown ? <p className="bt-small">{said.unknown}</p> : null}
              </>
            ) : null}
            {said.want ? <><h3>{said.want}</h3><ul className="bt-buy">{said.buy.map((one, i) => <li key={i}>{one}</li>)}</ul></> : null}
            {said.enough ? <h3>{said.enough}</h3> : null}
            {reach || said.want ? <p className="bt-do">
              <ShareOnWhatsApp className="is-main" text={`${asMessage(said)}\n\n${address}${batchAt(batch)}`} label={page.send} />
              {said.buy.length ? <a className="btn btn-line" href={`/roxi/chat#di=${encodeURIComponent(put(page.listAsk, { things: said.buy.map((one) => one.trim()).join(', ') }))}`}>{page.list}</a> : null}
            </p> : null}
          </>
        ) : <p className="bt-trouble">{page.missing}</p>}
        <p className="bt-small">{page.private}</p>
      </section>
    </div>
  );
}
