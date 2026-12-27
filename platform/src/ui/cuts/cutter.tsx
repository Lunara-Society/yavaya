'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { CUT_RULES, CUT_THINGS, CUT_UNITS, type Blade, type CutThing, type CutUnit } from '@/config/cuts';
import type { CutsWords } from '@/i18n/cuts';
import { put } from '@/i18n/greeting';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { ShareOnWhatsApp } from '@/ui/site/share-whatsapp';
import { FIRST_JOB, jobAt, lengthOf, readJob, sayLength, type Job } from './link';
import { planCuts, type Cut, type Plan } from './plan';
import { asMessage, sayPlan, together, withUnit } from './say';

/** A length as it is written, for a half-written number to stay as it is. `exact`: what it was before the unit was changed, because 6 metres are not 19.69 feet. */
type Written = { text: string; exact?: number };
type Row = { key: number; count: string; length: Written };
const UNITS = Object.keys(CUT_UNITS) as CutUnit[];
const BLADES = Object.keys(CUT_RULES.blades) as Blade[];
/** How many. Matches "8" and "120"; rejects "1.5" and "". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B1%2C3%7D%24 */
const MANY = /^\d{1,3}$/;
/** An amount of money. Matches "350" and "1,200.50"; rejects "C$350". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%5B%5Cd%2C%5D%7B0%2C9%7D%28%3F%3A%5C.%5Cd%7B1%2C2%7D%29%3F%24 */
const MONEY = /^\d[\d,]{0,9}(?:\.\d{1,2})?$/;
const measured = ({ text, exact }: Written, unit: CutUnit): number => exact ?? lengthOf(text, unit);
const rowsOf = ({ pieces, unit }: Job): Row[] => pieces.map(({ length, count }, key) => ({ key, count: String(count), length: { text: sayLength(length, unit) } }));

/** A bar with its cuts, to scale. */
function Bar({ cut, job, words }: { cut: Cut; job: Job; words: CutsWords }) {
  const share = (length: number) => `${(length / job.bar) * 100}%`;
  return (
    <div className="ct-bar" data-thing={job.thing} aria-hidden="true">
      {together(cut.pieces).map(({ length, count }) => (
        <div key={length} className="ct-group" style={{ flexBasis: share((length + CUT_RULES.blades[job.blade]) * count) }}>
          <div>{Array.from({ length: count }, (_, i) => <i key={i} />)}</div>
          {/* A name that does not fit over its piece is read below. */}
          {(length * count) / job.bar > 0.13 ? <span>{sayLength(length, job.unit)}</span> : null}
        </div>
      ))}
      {cut.left / job.bar > 0.004 ? <div className="ct-group is-left"><div><i /></div>{cut.left / job.bar > 0.2 ? <span>{withUnit(cut.left, job, words)}</span> : null}</div> : null}
    </div>
  );
}

/** "¿Cómo lo corto?" (docs/CUTS.md). Worked out here, on the telephone, at each letter. */
export function Cutter({ words, locale, coin, coins, address }: { words: CutsWords; locale: string; coin: string | null; coins: Readonly<Record<string, string>>; /** Of the site, for the link that they send. */ address: string }) {
  const { page } = words;
  const id = useId();
  const [thing, setThing] = useState<CutThing>(FIRST_JOB.thing);
  const [unit, setUnit] = useState<CutUnit>(FIRST_JOB.unit);
  const [bar, setBar] = useState<Written>({ text: sayLength(FIRST_JOB.bar, FIRST_JOB.unit) });
  const [blade, setBlade] = useState<Blade>(FIRST_JOB.blade);
  const [rows, setRows] = useState<Row[]>(rowsOf(FIRST_JOB));
  const [price, setPrice] = useState('');
  const [money, setMoney] = useState(coin);

  useEffect(() => {
    const job = readJob(location.hash);
    if (job) { setThing(job.thing); setUnit(job.unit); setBar({ text: sayLength(job.bar, job.unit) }); setBlade(job.blade); setRows(rowsOf(job)); }
    if (!coin) setMoney(coins[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? null);
  }, [coin, coins]);

  /** The same lengths, read in another unit: nobody writes them again. */
  const changeUnit = (next: CutUnit) => {
    const turned = (written: Written): Written => { const length = measured(written, unit); return Number.isNaN(length) ? written : { text: sayLength(length, next), exact: length }; };
    setBar(turned(bar)); setRows(rows.map((row) => ({ ...row, length: turned(row.length) }))); setUnit(next);
  };
  const change = (key: number, what: Partial<Row>) => setRows(rows.map((row) => (row.key === key ? { ...row, ...what } : row)));

  const { job, plan, trouble } = useMemo((): { job?: Job; plan?: Plan; trouble?: string } => {
    const long = measured(bar, unit);
    const pieces = rows.map((row) => ({ count: MANY.test(row.count.trim()) ? Number(row.count) : 0, length: measured(row.length, unit) })).filter(({ count, length }) => count > 0 && !Number.isNaN(length));
    if (Number.isNaN(long) || !pieces.length) return { trouble: words.missing };
    const wanted: Job = { thing, unit, bar: long, blade, pieces };
    const tooLong = pieces.find(({ length }) => length > long);
    if (tooLong) return { trouble: put(words.tooLong, { length: withUnit(tooLong.length, wanted, words), bar: withUnit(long, wanted, words) }) };
    if (pieces.reduce((sum, { count }) => sum + count, 0) > CUT_RULES.pieces) return { trouble: put(words.tooMany, { n: CUT_RULES.pieces }) };
    return { job: wanted, plan: planCuts(long, CUT_RULES.blades[blade], pieces) ?? undefined };
  }, [bar, unit, rows, blade, thing, words]);

  const said = job && plan ? sayPlan(job, plan, words) : null;
  const each = MONEY.test(price.trim()) ? Number(price.replaceAll(',', '')) : 0;
  const cost = (many: number) => (money ? formatLocalPrice(Math.round(many * each * 100), money, locale) : new Intl.NumberFormat(locale).format(many * each));

  return (
    <div className="ct">
      <header><h1>{page.h1}</h1><p>{page.lead}</p></header>

      <form className="ct-form" onSubmit={(event) => event.preventDefault()}>
        <fieldset><legend>{page.what}</legend>
          <div className="ct-chips">{CUT_THINGS.map((one) => <label key={one}><input type="radio" name="thing" checked={thing === one} onChange={() => setThing(one)} /><span>{words.things[one][0]}</span></label>)}</div>
        </fieldset>
        <div className="ct-two">
          <div className="ct-field"><label htmlFor={`${id}bar`}>{page.bar}</label><input id={`${id}bar`} inputMode="decimal" autoComplete="off" value={bar.text} onChange={(event) => setBar({ text: event.target.value })} /></div>
          <div className="ct-field"><label htmlFor={`${id}unit`}>{page.unit}</label><select id={`${id}unit`} value={unit} onChange={(event) => changeUnit(event.target.value as CutUnit)}>{UNITS.map((one) => <option key={one} value={one}>{words.units[one].name}</option>)}</select></div>
        </div>
        <fieldset><legend>{page.pieces}</legend>
          <ul className="ct-rows">
            {rows.map((row, i) => (
              <li key={row.key}>
                <label><small aria-hidden={i > 0}>{i === 0 ? page.count : ''}</small><input aria-label={page.count} inputMode="numeric" autoComplete="off" value={row.count} onChange={(event) => change(row.key, { count: event.target.value })} /></label>
                <i aria-hidden="true">×</i>
                <label><small aria-hidden={i > 0}>{i === 0 ? page.length : ''}</small><input aria-label={page.length} inputMode="decimal" autoComplete="off" value={row.length.text} onChange={(event) => change(row.key, { length: { text: event.target.value } })} /></label>
                <button type="button" aria-label={page.remove} disabled={rows.length === 1} onClick={() => setRows(rows.filter(({ key }) => key !== row.key))}>✕</button>
              </li>
            ))}
          </ul>
          {rows.length < CUT_RULES.lines ? <button type="button" className="ct-add" onClick={() => setRows([...rows, { key: Math.max(...rows.map(({ key }) => key)) + 1, count: '', length: { text: '' } }])}>+ {page.add}</button> : null}
        </fieldset>
        {/* Most cut with a disc, and that is already counted: the answer is not pushed off the screen for this. */}
        <details className="ct-more"><summary>{page.more}</summary>
          <div className="ct-field"><label htmlFor={`${id}blade`}>{page.blade}</label><small>{page.bladeHint}</small><select id={`${id}blade`} value={blade} onChange={(event) => setBlade(event.target.value as Blade)}>{BLADES.map((one) => <option key={one} value={one}>{words.blades[one]}</option>)}</select></div>
          <div className="ct-field"><label htmlFor={`${id}price`}>{page.price}</label><input id={`${id}price`} inputMode="decimal" autoComplete="off" value={price} onChange={(event) => setPrice(event.target.value)} /></div>
        </details>
      </form>

      <section className="ct-plan" aria-live="polite">
        {said && plan && job ? (
          <>
            <h2>{said.buy}</h2>
            <p>{[said.sure, each ? put(words.costs, { total: cost(plan.bars) }) : ''].filter(Boolean).join(' ')}</p>
            {said.apart ? <p>{[said.apart, each ? put(words.saves, { total: cost(plan.apart - plan.bars) }) : ''].filter(Boolean).join(' ')}</p> : null}
            <ol>{plan.cuts.map((cut, i) => <li key={cut.pieces.join()}><h3>{said.bars[i]!.title}</h3><Bar cut={cut} job={job} words={words} /><p>{said.bars[i]!.pieces} <span>({said.bars[i]!.left})</span></p></li>)}</ol>
            {said.longest ? <p>{said.longest}</p> : null}
            <p className="ct-check">{page.check}</p>
            <p className="ct-do"><ShareOnWhatsApp className="is-main" text={`${asMessage(said)}\n\n${address}${jobAt(job)}`} label={page.send} /><button type="button" className="btn btn-line" onClick={() => window.print()}>{page.print}</button></p>
          </>
        ) : <p className="ct-trouble">{trouble}</p>}
        <p className="ct-small">{page.private}</p>
      </section>
    </div>
  );
}
