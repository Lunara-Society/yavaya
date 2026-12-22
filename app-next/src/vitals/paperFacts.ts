import { hourWords } from '../salud/careFacts.ts';
import type { Medicine } from '../salud/careFacts.ts';
import { escapeHtml } from '../salud/sheetFacts.ts';
import { KIND_WORDS, VITALS as W } from '../words/vitals.ts';
import { aboutOf, noteOf } from './dialWords.ts';
import { inPeriod, pictureOf, summaryOf, type Period, type Picture } from './chartFacts.ts';
import { KINDS, readingsOf, written, type Book, type Kind, type Person } from './vitalsFacts.ts';

/**
 * The sheet a doctor reads in ten seconds: the averages first, how it went as a picture, and every reading with its day and
 * hour. It says what was measured and nothing else.
 */
export type Section = { kind: Kind; title: string; unit: string; summary: ReturnType<typeof summaryOf>; count: number; picture: Picture; rows: Array<{ day: string; hour: string; value: string; note: string }> };
export type Sheet = { who: string; sections: Section[]; takes: string[] };
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

const two = (n: number) => String(n).padStart(2, '0');
const hourOf = (at: number): string => { const date = new Date(at); return hourWords(`${two(date.getHours())}:${two(date.getMinutes())}`); };
const dayOf = (at: number): string => new Date(at).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }).replaceAll('.', '');

export function sheetOf(book: Book, person: Person, medicines: readonly Medicine[], period: Period, now: number): Sheet {
  const sections = KINDS.flatMap((kind): Section[] => {
    const readings = inPeriod(readingsOf(book, person.id, kind), period, now);
    if (readings.length === 0) return [];
    const { name, unit } = KIND_WORDS[kind];
    return [{
      kind, title: name, unit, summary: summaryOf(readings, kind), count: readings.reduce((sum, { of = 1 }) => sum + of, 0), picture: pictureOf(readings, kind, person, period, now),
      rows: readings.map((one) => ({ day: dayOf(one.at), hour: hourOf(one.at), value: written(one), note: noteOf(one) })),
    }];
  });
  return {
    who: [person.name, person.name ? lower(aboutOf(person)) : aboutOf(person)].filter(Boolean).join(', '), sections,
    takes: medicines.map(({ name, dose, times }) => [[name, dose].filter(Boolean).join(' '), times.map(hourWords).join(', ')].filter(Boolean).join(': ')),
  };
}

/** The same, as a message: WhatsApp is how most doctors here are asked. */
const MOST_LINES = 14;
export function messageOf({ who, sections, takes }: Sheet): string {
  const parts = sections.map(({ title, unit, summary, rows }) => [
    `*${title}* (${unit})`, ...summary.map(({ name, value }) => `${name}: ${value}`), ...rows.slice(0, MOST_LINES).map(({ day, hour, value, note }) => `${day}, ${hour}: ${value}${note ? ` (${note})` : ''}`),
  ].join('\n'));
  return [who, ...parts, takes.length ? `*${W.takes}*\n${takes.join('\n')}` : ''].filter(Boolean).join('\n\n');
}

const WIDE = 640;
const GUTTER = 34;
const ACROSS = WIDE - GUTTER;
const HIGH = 170;
const FOOT = 20;
const EDGE = 8;
/** The first and the last date are written inwards, or the paper would cut them: "23 nov" would read "3 nov". */
const NEAR_EDGE = 0.05;
function anchorOf(x: number): 'start' | 'middle' | 'end' {
  if (x < NEAR_EDGE) return 'start';
  return x > 1 - NEAR_EDGE ? 'end' : 'middle';
}
/** The picture, black on white, for paper. */
function drawing({ picture: { items, ticks, limits, low, high }, kind }: Section): string {
  const y = (n: number) => (EDGE + (1 - (n - low) / (high - low)) * (HIGH - FOOT - EDGE * 2)).toFixed(1);
  const mark = ({ x, measure }: Picture['items'][number]) => {
    const at = x * ACROSS;
    if (kind === 'pressure' && measure.lower !== undefined) return `<rect x="${(at - 4).toFixed(1)}" y="${y(measure.upper)}" width="8" height="${Math.max(4, Number(y(measure.lower)) - Number(y(measure.upper))).toFixed(1)}" rx="3" fill="#222"/>`;
    return `<circle cx="${at.toFixed(1)}" cy="${y(measure.upper)}" r="4" fill="${measure.when === 'after' ? '#fff' : '#222'}" stroke="#222" stroke-width="1.6"/>`;
  };
  return `<svg viewBox="0 0 ${WIDE} ${HIGH}">${limits.map(({ at }) => `<line x1="0" x2="${ACROSS}" y1="${y(at)}" y2="${y(at)}" stroke="#777" stroke-dasharray="6 4"/><text x="${WIDE}" y="${Number(y(at)) + 4}" font-size="11" fill="#555" text-anchor="end">${at}</text>`).join('')}<line x1="0" x2="${WIDE}" y1="${HIGH - FOOT}" y2="${HIGH - FOOT}" stroke="#bbb"/>${ticks.map(({ x, text }) => `<text x="${(x * ACROSS).toFixed(1)}" y="${HIGH - 5}" font-size="11" fill="#555" text-anchor="${anchorOf(x)}">${escapeHtml(text)}</text>`).join('')}${items.map(mark).join('')}</svg><p class="lines">${escapeHtml(limits.map(({ text }) => text).filter(Boolean).join('. '))}</p>`;
}

export function sheetHtml(sheet: Sheet, made: string): string {
  const { columns } = W;
  const section = (one: Section) => `<section><div class="whole"><h2>${escapeHtml(one.title)} <small>${escapeHtml(one.unit)} · ${escapeHtml(W.measured(one.count))}</small></h2>
<div class="means">${one.summary.map(({ name, value }) => `<div><b>${escapeHtml(value)}</b>${escapeHtml(name)}</div>`).join('')}</div>${drawing(one)}</div>
<table><tr><th>${columns.day}</th><th>${columns.hour}</th><th>${columns.number}</th><th>${columns.note}</th></tr>${one.rows.map(({ day, hour, value, note }) => `<tr><td>${escapeHtml(day)}</td><td>${escapeHtml(hour)}</td><td><b>${escapeHtml(value)}</b></td><td>${escapeHtml(note)}</td></tr>`).join('')}</table></section>`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
@page{margin:15mm}body{font-family:Georgia,'Noto Serif',serif;color:#151515;margin:0}h1{font-size:23pt;font-weight:400;margin:0 0 1mm}.who{font-size:14pt;margin:0 0 6mm}
h2{font-size:16pt;font-weight:400;margin:7mm 0 3mm}small{font-size:10pt;color:#555}.means{display:flex;gap:9mm;margin:0 0 4mm}.means div{font-size:10pt;color:#444}.means b{display:block;font-size:21pt;font-weight:400;color:#111}
svg{width:100%;height:auto;margin:0 0 1mm}.lines{font-size:9.5pt;color:#555;margin:0 0 4mm}table{border-collapse:collapse;width:100%;font-size:11.5pt}th{text-align:left;font-size:9.5pt;color:#555;font-weight:400;padding:0 4mm 1.5mm 0}
td{padding:1.7mm 4mm 1.7mm 0;border-top:.3mm solid #d5d0c5}tr,.whole{page-break-inside:avoid}ul{margin:0;padding-left:5mm;font-size:12pt;line-height:1.5}footer{margin-top:9mm;font-size:9.5pt;color:#555}</style></head><body>
<h1>${escapeHtml(W.heading)}</h1><p class="who">${escapeHtml(sheet.who)}</p>${sheet.sections.map(section).join('')}
${sheet.takes.length ? `<section><h2>${escapeHtml(W.takes)}</h2><ul>${sheet.takes.map((one) => `<li>${escapeHtml(one)}</li>`).join('')}</ul></section>` : ''}<footer>${escapeHtml(made)}</footer></body></html>`;
}
