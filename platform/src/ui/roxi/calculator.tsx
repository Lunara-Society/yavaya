'use client';

import { useId, useState } from 'react';
import type { Locale } from '@/i18n/config';
import { sumWords, type SumWords } from '@/i18n/guides/sums';
import { answerSum, dial, type SumAnswer } from '@/server/domains/roxi/guides/sum-answer';
import { ENDINGS, PAY_COUNTRIES } from '@/server/domains/roxi/guides/pay';
import type { SumKind } from '@/server/domains/roxi/guides/sum-kinds';

/**
 * One of Roxi's sums, on the person's own phone. Nothing is sent: what
 * somebody earns or owes is worked out here and forgotten when they leave
 * (sum-answer.ts is the same code that Roxi asks on the server). The answer
 * changes as they write, so there is no button to look for.
 */
type FieldKey = keyof SumWords['fields'];
type Field = { name: string; label: FieldKey; kind: 'amount' | 'date' | 'every' | 'ending' | 'country'; optional?: true; first?: string };

const amount = (name: string, label: FieldKey, more: Partial<Field> = {}): Field => ({ name, label, kind: 'amount', ...more });
const date = (name: string, label: FieldKey): Field => ({ name, label, kind: 'date' });
const COUNTRY: Field = { name: 'country', label: 'monthly', kind: 'country' };

const FIELDS: Record<SumKind, readonly Field[]> = {
  year_end_pay: [COUNTRY, amount('monthly', 'monthly'), date('start', 'start')],
  leaving_job: [COUNTRY, { name: 'ending', label: 'ending', kind: 'ending', first: 'fired' }, amount('monthly', 'monthly'), date('start', 'start'), date('end', 'end'), amount('vacation', 'vacation', { optional: true })],
  saving: [amount('target', 'target'), amount('have', 'have', { optional: true }), date('by', 'by'), { name: 'every', label: 'every', kind: 'every', first: 'week' }],
  loan: [amount('get', 'get'), amount('pay', 'pay'), amount('times', 'times'), { name: 'every', label: 'payEvery', kind: 'every', first: 'month' }],
  price: [amount('materials', 'materials'), amount('other', 'other', { optional: true }), amount('hours', 'hours'), amount('hourly', 'hourly'), amount('units', 'units'), amount('gain', 'gain', { first: '30' })],
  split: [amount('total', 'total'), amount('people', 'people'), amount('tip', 'tip', { optional: true })],
  cheaper: [amount('price1', 'price1'), amount('amount1', 'amount1'), amount('price2', 'price2'), amount('amount2', 'amount2')],
  power: [amount('watts', 'watts'), amount('hours', 'hoursDay'), amount('rate', 'rate'), amount('days', 'days', { first: '30' })],
  days: [date('to', 'to')],
};
const EVERY = ['day', 'week', 'fortnight', 'month'] as const;
const needed = (field: Field) => !field.optional;

/** The answer as somebody would paste it to a friend. */
const asText = (answer: SumAnswer): string => [answer.headline, ...answer.details, ...answer.lines.map((line) => `${line.label}: ${line.amount}`), 'yavaya.lat/roxi/guias'].join('\n');

export function Calculator({ kind, locale, country, title }: { kind: SumKind; locale: Locale; country?: string; title: string }) {
  const words = sumWords(locale);
  const id = useId();
  const fields = FIELDS[kind];
  const [given, setGiven] = useState<Record<string, string>>(() => Object.fromEntries(fields.flatMap((field) => (field.kind === 'country' ? [[field.name, (PAY_COUNTRIES as readonly string[]).includes(country ?? '') ? country! : '']] : field.first ? [[field.name, field.first]] : []))));
  const [copied, setCopied] = useState(false);
  const set = (name: string, value: string) => {
    setCopied(false);
    setGiven((before) => ({ ...before, [name]: value }));
  };
  const full = fields.filter(needed).every((field) => (given[field.name] ?? '').trim() !== '');
  const answer = full ? answerSum(kind, given, locale) : null;

  const control = (field: Field) => {
    const shared = { id: `${id}-${field.name}`, name: field.name, value: given[field.name] ?? '' };
    if (field.kind === 'country') {
      return (
        <select {...shared} onChange={(event) => set(field.name, event.target.value)}>
          <option value="">{words.ui.chooseCountry}</option>
          {PAY_COUNTRIES.map((code) => <option key={code} value={code}>{words.countries[code]}</option>)}
        </select>
      );
    }
    if (field.kind === 'ending' || field.kind === 'every') {
      const options = field.kind === 'ending' ? ENDINGS.map((key) => [key, words.endings[key]] as const) : EVERY.map((key) => [key, words.every[key]] as const);
      return <select {...shared} onChange={(event) => set(field.name, event.target.value)}>{options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>;
    }
    if (field.kind === 'date') return <input {...shared} type="date" onChange={(event) => set(field.name, event.target.value)} />;
    return <input {...shared} type="text" inputMode="decimal" autoComplete="off" onChange={(event) => set(field.name, event.target.value)} />;
  };

  return (
    <section className="gc" aria-label={title}>
      {/* A form so that the phone's keyboard offers "next"; it goes nowhere. */}
      <form className="gc-ask" onSubmit={(event) => event.preventDefault()} noValidate>
        {fields.map((field) => (
          <p key={field.name} className={`gc-field is-${field.kind}`}>
            <label htmlFor={`${id}-${field.name}`}>
              {field.kind === 'country' ? words.ui.country : words.fields[field.label]}
              {field.optional ? <small> {words.ui.optional}</small> : null}
            </label>
            {control(field)}
          </p>
        ))}
        <p className="gc-private">{words.ui.private}</p>
      </form>

      <div className="gc-answer" aria-live="polite">
        {!answer ? (
          <p className="gc-wait">{full ? words.ui.error : words.ui.waiting}</p>
        ) : (
          <>
            <p className="gc-headline">{answer.headline}</p>
            {answer.details.map((detail) => <p key={detail} className="gc-detail">{detail}</p>)}
            {answer.bars ? (
              <ul className="gc-bars">
                {answer.bars.map((bar) => (
                  <li key={bar.label} className={bar.gold ? 'is-gold' : undefined}>
                    <span>{bar.label}</span> <b>{bar.amount}</b>
                    <i aria-hidden="true" style={{ transform: `scaleX(${Math.max(0.02, bar.share)})` }} />
                  </li>
                ))}
              </ul>
            ) : null}
            {answer.lines.length ? (
              <ul className="gc-bars is-lines">
                {answer.lines.map((line) => (
                  <li key={line.label} className="is-gold">
                    <span>{line.label}</span> <b>{line.amount}</b>
                    <i aria-hidden="true" style={{ transform: `scaleX(${Math.max(0.02, line.share)})` }} />
                    <small>{[line.due, ...line.notes, line.law].filter(Boolean).join(' · ')}</small>
                  </li>
                ))}
              </ul>
            ) : null}
            {answer.estimate ? <p className="gc-detail">{answer.estimate}</p> : null}
            {answer.office ? (
              <p className="gc-office">
                <span>{words.ui.office}</span> <b>{answer.office.name}</b>
                {answer.office.phone ? <a href={dial(answer.office.phone)}>{words.ui.call(answer.office.phone)}</a> : answer.office.web ? <a href={answer.office.web} rel="noopener">{words.ui.official}</a> : null}
              </p>
            ) : null}
            <p className="gc-send">
              <button type="button" onClick={() => void navigator.clipboard?.writeText(asText(answer)).then(() => setCopied(true), () => setCopied(false))}>{copied ? words.ui.copied : words.ui.copy}</button>
              <a href={`https://wa.me/?text=${encodeURIComponent(asText(answer))}`} target="_blank" rel="noopener">{words.ui.share}</a>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
