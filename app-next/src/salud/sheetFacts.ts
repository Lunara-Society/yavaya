import { BACK_ZONES, ZONES } from '../engine/zones.ts';
import type { Lookup } from '../words/lookup.ts';

/**
 * The sheet for the doctor as plain facts, and as the sentences a person reads or hears. It says what
 * the person marked and nothing else: no cause is guessed, and no advice given but one, when what they
 * marked is something no appointment should wait for.
 */
export type Pain = { level: number; feels: string[] };
export type DoctorSheet = {
  who: string;
  age: string;
  pains: Record<number, Pain>;
  since: string | null;
  course: string | null;
  also: string[];
  takes: string;
  allergies: string;
  conditions: string;
  questions: string;
};

export const EMPTY: DoctorSheet = { who: '', age: '', pains: {}, since: null, course: null, also: [], takes: '', allergies: '', conditions: '', questions: '' };

const HEAD = 1;
const CHEST = 4;
const STRONG = 7;
const WORST = 9;
/** Said by anybody who teaches first aid: these do not wait for an appointment. */
const NOW: readonly string[] = ['breath', 'bleeding', 'faint', 'weak'];

/** Whether something marked should not wait. It names no illness; it only refuses to stay quiet. */
export const cannotWait = (sheet: DoctorSheet): boolean =>
  sheet.also.some((item) => NOW.includes(item))
  || Object.entries(sheet.pains).some(([zone, pain]) => pain.level >= WORST || (pain.level >= STRONG && [HEAD, CHEST].includes(Number(zone))));

type Words = { painShow: (level: number) => string; feel: Lookup; sinceWhen: Lookup; courses: Lookup; alsos: Lookup };
export type Line = { name: string; text: string };

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Every line of the sheet that has something to say, strongest pain first. */
export function sheetLines(sheet: DoctorSheet, words: Words): Line[] {
  const pains = Object.entries(sheet.pains)
    .map(([zone, pain]) => ({ zone: Number(zone), ...pain }))
    .sort((a, b) => b.level - a.level)
    .map((pain) => ({ name: ZONES[pain.zone] ?? '', text: [words.painShow(pain.level), pain.feels.map((feel) => lower(words.feel[feel] ?? feel)).join(', ')].filter(Boolean).join('. ') }));
  const when = [sheet.since ? words.sinceWhen[sheet.since] : '', sheet.course ? words.courses[sheet.course] : ''].filter(Boolean).join('. ');
  const rest: Line[] = [
    { name: 'Desde cuándo', text: when },
    { name: 'También', text: sheet.also.map((item, i) => (i === 0 ? (words.alsos[item] ?? item) : lower(words.alsos[item] ?? item))).join(', ') },
    { name: 'Medicinas', text: sheet.takes.trim() },
    { name: 'Alergias', text: sheet.allergies.trim() },
    { name: 'Enfermedades', text: sheet.conditions.trim() },
    { name: 'Quiere preguntar', text: sheet.questions.trim() },
  ];
  return [...pains, ...rest].filter((line) => line.text !== '');
}

/** The same sheet, to be heard. */
export const sheetSpeech = (sheet: DoctorSheet, words: Words): string =>
  [[sheet.who.trim(), sheet.age.trim() ? `${sheet.age.trim()} años` : ''].filter(Boolean).join(', '), ...sheetLines(sheet, words).map((line) => `${line.name}: ${line.text}`)].filter(Boolean).join('. ').concat('.');

/** The four characters that would end or open a tag, so what somebody writes prints as they wrote it. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%26%3C%3E%22%5D */
const RISKY = /[&<>"]/g;
const SAFE: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const escapeHtml = (text: string): string => text.replace(RISKY, (char) => SAFE[char] ?? char);

type Spot = { x: number; y: number };

/** The page that is printed or sent: large type, black on white, one side, with the body drawn from the front and from behind. */
export function sheetHtml(sheet: DoctorSheet, words: Words & { made: string; heading: string }, outline: string, spot: (zone: number) => Spot): string {
  const marks = (behind: boolean) =>
    Object.entries(sheet.pains)
      .filter(([zone]) => BACK_ZONES.includes(Number(zone)) === behind)
      .map(([zone, pain]) => {
        const at = spot(Number(zone));
        const x = behind ? 100 - at.x : at.x;
        return `<circle cx="${x.toFixed(1)}" cy="${at.y.toFixed(1)}" r="6.2" fill="#9b1c1c"/><text x="${x.toFixed(1)}" y="${(at.y + 2.6).toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="700" fill="#fff">${pain.level}</text>`;
      })
      .join('');
  const figure = (behind: boolean, title: string) =>
    `<figure><svg viewBox="0 0 100 200"><path d="${outline}" ${behind ? 'transform="translate(100 0) scale(-1 1)"' : ''} fill="#f4f1ea" stroke="#222" stroke-width="0.9" stroke-linejoin="round"/>${marks(behind)}</svg><figcaption>${title}</figcaption></figure>`;
  const who = [sheet.who.trim(), sheet.age.trim() ? `${sheet.age.trim()} años` : ''].filter(Boolean).join(', ');
  const rows = sheetLines(sheet, words).map((line) => `<tr><th>${escapeHtml(line.name)}</th><td>${escapeHtml(line.text)}</td></tr>`).join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
@page{margin:16mm}body{font-family:Georgia,'Noto Serif',serif;color:#151515;margin:0}h1{font-size:25pt;font-weight:400;margin:0 0 2mm}
.who{font-size:15pt;margin:0 0 7mm}.sheet{display:flex;gap:9mm;align-items:flex-start}.bodies{display:flex;gap:4mm;flex:0 0 62mm}figure{margin:0;flex:1;text-align:center}
svg{width:100%;height:auto}figcaption{font-size:9pt;color:#555}table{border-collapse:collapse;flex:1;font-size:12.5pt;line-height:1.42}
th{text-align:left;font-weight:700;padding:2.6mm 5mm 2.6mm 0;vertical-align:top;width:34%}td{padding:2.6mm 0;vertical-align:top}tr+tr th,tr+tr td{border-top:.3mm solid #cfcabf}
footer{margin-top:9mm;font-size:9.5pt;color:#555}</style></head><body><h1>${escapeHtml(words.heading)}</h1><p class="who">${escapeHtml(who)}</p>
<div class="sheet"><div class="bodies">${figure(false, 'De frente')}${figure(true, 'Por detrás')}</div><table>${rows}</table></div><footer>${escapeHtml(words.made)}</footer></body></html>`;
}
