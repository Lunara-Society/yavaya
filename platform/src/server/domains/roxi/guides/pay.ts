/**
 * What somebody is owed at work, by the law of their country: the aguinaldo
 * and its sisters, and what comes when a job ends.
 *
 * Every rule was read on 24 December 2026 in the text or the page named in
 * docs/roxi/GUIDES.md. Before changing one, read the article itself. The
 * result is an estimate from what the person said (one salary, no commissions
 * or overtime), and every answer says so and names the office that decides.
 */
export const PAY_COUNTRIES = ['ni', 'gt', 'sv', 'hn', 'cr', 'pa', 'mx'] as const;
export type PayCountry = (typeof PAY_COUNTRIES)[number];
export const isPayCountry = (value: unknown): value is PayCountry => (PAY_COUNTRIES as readonly unknown[]).includes(value);

/** How the job ended: sent away without a good reason, they resigned, or sent away for a proven fault. */
export const ENDINGS = ['fired', 'resigned', 'fault'] as const;
export type Ending = (typeof ENDINGS)[number];

export type PayKey = 'aguinaldo' | 'aguinaldo_part' | 'bono14' | 'fourteenth' | 'decimo' | 'quincena25' | 'severance' | 'notice' | 'seniority' | 'resignation' | 'vacation' | 'vacation_extra';
/** One amount, the law it comes from, and when it is paid. `high` when the law is read in two ways. */
export type PayLine = { key: PayKey; amount: number; high?: number; law: string; due?: string; notes?: PayNote[] };
export type PayNote = 'late_day' | 'two_halves' | 'three_parts' | 'floor_month' | 'cap_minimum_wage' | 'notice_if_not_given' | 'article_43' | 'written_notice' | 'ordinary_only' | 'two_readings' | 'indefinite_only' | 'from_2027' | 'minimum' | 'cap_months' | 'working_days' | 'if_you_stay';

const DAY = 86_400_000;
const at = (year: number, month: number, day: number): number => Date.UTC(year, month - 1, day);
const iso = (time: number): string => new Date(time).toISOString().slice(0, 10);
/** Days of work between two dates, both worked. */
const worked = (from: number, to: number): number => Math.max(0, Math.round((to - from) / DAY) + 1);
const yearOf = (time: number): number => new Date(time).getUTCFullYear();

/** The part of a year somebody worked inside a period, never more than the whole. */
const share = (start: number, from: number, to: number): number => Math.min(1, worked(Math.max(start, from), to) / 365);

export type Job = { country: PayCountry; /** Ordinary salary of a month, in their own money. */ monthly: number; /** First day at work. */ start: Date };
type Given = { country: PayCountry; monthly: number; start: number };
const given = (job: Job): Given => ({ ...job, start: at(job.start.getUTCFullYear(), job.start.getUTCMonth() + 1, job.start.getUTCDate()) });

/** El Salvador, art. 198: how many days of salary, by the years they have been there. */
const salvadorDays = (years: number): number => (years < 3 ? 15 : years < 10 ? 19 : 21);
const yearsUntil = (start: number, day: number): number => worked(start, day) / 365.25;

/** People ask about a payment until it is long gone: for this many days after its last day, it is still the one they mean. */
const STILL_ASKED = 60;
/** The year of the payment somebody means today: the last one while it is recent, and then the next. */
function yearMeant(today: number, month: number, day: number): number {
  const year = yearOf(today);
  return [year - 1, year, year + 1].find((candidate) => at(candidate, month, day) + STILL_ASKED * DAY >= today)!;
}

/** What is paid to somebody who goes on working, around `now`. The one that is closest comes first. */
export function yearEndPay(job: Job, now: Date): PayLine[] {
  const { country, monthly, start } = given(job);
  const today = at(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate());
  const lines: PayLine[] = [];
  /** `from` and `to`: the year that counts. When it has not ended, the amount supposes that they stay until then. */
  const add = (key: PayKey, amount: number, to: number, due: number, law: string, notes: PayNote[] = []) => {
    if (amount > 0) lines.push({ key, amount, law, due: iso(due), notes: to > today ? [...notes, 'if_you_stay'] : notes });
  };
  /** The aguinaldo of the countries that count from 1 December to 30 November. */
  const december = (dueDay: number, law: string, notes?: PayNote[]) => {
    const year = yearMeant(today, 12, dueDay);
    const to = at(year, 11, 30);
    add('aguinaldo', monthly * share(start, at(year - 1, 12, 1), to), to, at(year, 12, dueDay), law, notes);
  };
  /** The one of the middle of the year, counted from 1 July to 30 June. */
  const middle = (key: PayKey, month: number, day: number, law: string) => {
    const year = yearMeant(today, month, day);
    const to = at(year, 6, 30);
    add(key, monthly * share(start, at(year - 1, 7, 1), to), to, at(year, month, day), law);
  };
  switch (country) {
    case 'ni': december(10, 'Código del Trabajo, arts. 93 a 97', ['late_day']); break;
    case 'gt':
      december(15, 'Decreto 76-78, art. 1', ['two_halves']);
      middle('bono14', 7, 15, 'Decreto 42-92, arts. 1 a 3');
      break;
    case 'sv': {
      // The day that decides who has a full year is 12 December since Decreto 669 of 2026.
      const year = yearMeant(today, 12, 20);
      const mark = at(year, 12, 12);
      add('aguinaldo', (monthly / 30) * salvadorDays(yearsUntil(start, mark)) * Math.min(1, worked(start, mark) / 365), mark, at(year, 12, 20), 'Código de Trabajo, arts. 197 a 202, reformados por el Decreto 669 de 2026', ['minimum']);
      const january = at(yearMeant(today, 1, 25), 1, 25);
      if (monthly <= SALVADOR_25.upTo) add('quincena25', (monthly / 2) * Math.min(1, worked(start, january) / 365), january, january, 'Ley Especial Quincena Veinticinco', ['from_2027']);
      break;
    }
    case 'hn': {
      const year = yearMeant(today, 12, 31);
      add('aguinaldo', monthly * share(start, at(year, 1, 1), at(year, 12, 31)), at(year, 12, 31), at(year, 12, 31), 'Decreto 112-82, décimo tercer mes');
      middle('fourteenth', 6, 30, 'Decreto 135-94 y Acuerdo 02-95');
      break;
    }
    case 'cr': december(20, 'Ley 2412'); break;
    case 'pa': {
      const [from, to] = partida(today - DECIMO_STILL_ASKED * DAY);
      add('decimo', (monthly / 3) * (worked(Math.max(start, from), to) / worked(from, to)), to, to, 'Decreto de Gabinete 221 de 1971', ['three_parts']);
      break;
    }
    case 'mx': {
      const year = yearMeant(today, 12, 19);
      add('aguinaldo', (monthly / 30) * 15 * share(start, at(year, 1, 1), at(year, 12, 31)), at(year, 12, 31), at(year, 12, 19), 'Ley Federal del Trabajo, art. 87', ['minimum']);
    }
  }
  const away = (line: PayLine) => Math.abs(new Date(`${line.due}T00:00:00Z`).getTime() - today);
  return lines.sort((a, b) => away(a) - away(b));
}

/** Panama pays three times a year, so each part is asked about for less time. */
const DECIMO_STILL_ASKED = 20;
/** Only salaries up to this get El Salvador's extra fortnight. */
const SALVADOR_25 = { upTo: 1500 } as const;

/** Panama pays its thirteenth month in three parts: the one that is running on a day. */
function partida(day: number): [number, number] {
  const year = yearOf(day);
  const parts: Array<[number, number]> = [
    [at(year - 1, 12, 16), at(year, 4, 15)],
    [at(year, 4, 16), at(year, 8, 15)],
    [at(year, 8, 16), at(year, 12, 15)],
    [at(year, 12, 16), at(year + 1, 4, 15)],
  ];
  return parts.find(([, to]) => day <= to)!;
}

/** The last time a yearly date came, on or before a day: the period that is running. */
const since = (day: number, month: number, date: number): number => (at(yearOf(day), month, date) <= day ? at(yearOf(day), month, date) : at(yearOf(day) - 1, month, date));

/** Costa Rica, art. 29: days of salary by year, and never more than eight years. */
const COSTA_RICA_DAYS = [19.5, 20, 20.5, 21, 21.24, 21.5, 22, 22] as const;

/** Days of vacation somebody earns by their law, for the year they are in. Working days where the law says so. */
export function vacationDays(country: PayCountry, years: number): { days: number; law: string; working: boolean } {
  const whole = Math.floor(years);
  switch (country) {
    case 'ni': return { days: 30, law: 'Código del Trabajo, art. 76: 15 días por cada seis meses', working: false };
    case 'gt': return { days: 15, law: 'Código de Trabajo, art. 130', working: true };
    case 'sv': return { days: 15, law: 'Código de Trabajo, art. 177, con 30 % más', working: false };
    case 'hn': return { days: whole < 2 ? 10 : whole < 3 ? 12 : whole < 4 ? 15 : 20, law: 'Código del Trabajo, art. 346', working: true };
    case 'cr': return { days: 14, law: 'Código de Trabajo, art. 153: dos semanas por cada cincuenta', working: false };
    case 'pa': return { days: 30, law: 'Código de Trabajo, art. 54: 30 días por cada once meses', working: false };
    case 'mx': return { days: whole <= 1 ? 12 : whole <= 5 ? 10 + 2 * whole : 20 + 2 * Math.ceil((whole - 5) / 5), law: 'Ley Federal del Trabajo, arts. 76 y 80', working: true };
  }
}

/** Twice Mexico's general minimum wage of 2026, by day. It goes up every January. */
const MEXICO_SENIORITY = { dailyCap: 630.08 } as const;

/** What comes when a job of indefinite length ends. `vacationLeft`: days earned and not taken, when they know. */
export function leavingPay(job: Job & { end: Date; ending: Ending; vacationLeft?: number; noticeGiven?: boolean }): PayLine[] {
  const { country, monthly, start } = given(job);
  const end = at(job.end.getUTCFullYear(), job.end.getUTCMonth() + 1, job.end.getUTCDate());
  const days = worked(start, end);
  const years = days / 365.25;
  const months = years * 12;
  const daily = monthly / 30;
  const fired = job.ending === 'fired';
  const lines: PayLine[] = [];
  const running = (key: PayKey, whole: number, from: number, law: string, notes?: PayNote[]) => lines.push({ key, amount: whole * share(start, from, end), law, notes });

  switch (country) {
    case 'ni': {
      running('aguinaldo_part', monthly, since(end, 12, 1), 'Código del Trabajo, arts. 42, 93 y 95', ['late_day']);
      const earned = Math.min(years, 3) + (Math.max(0, years - 3) * 20) / 30;
      // Art. 45: never less than a month nor more than five. Art. 43 keeps it for whoever resigns.
      if (job.ending !== 'fault') lines.push({ key: fired ? 'severance' : 'resignation', amount: monthly * Math.min(5, Math.max(fired ? 1 : 0, earned)), law: fired ? 'Código del Trabajo, art. 45' : 'Código del Trabajo, arts. 43, 44 y 45', notes: fired ? ['floor_month'] : ['article_43'] });
      break;
    }
    case 'gt':
      running('aguinaldo_part', monthly, since(end, 12, 1), 'Decreto 76-78');
      running('bono14', monthly, since(end, 7, 1), 'Decreto 42-92, art. 3');
      // The ministry's own sum: the average salary, by fourteen, over twelve, by the days, over 365.
      if (fired) lines.push({ key: 'severance', amount: ((monthly * 14) / 12) * (days / 365), law: 'Código de Trabajo, art. 82; Decretos 76-78, art. 9, y 42-92, art. 4' });
      break;
    case 'sv':
      if (fired) {
        running('aguinaldo_part', daily * salvadorDays(years), since(end, 12, 12), 'Código de Trabajo, art. 202');
        lines.push({ key: 'severance', amount: Math.max(daily * 15, monthly * years), law: 'Código de Trabajo, art. 58', notes: ['cap_minimum_wage'] });
      } else if (job.ending === 'resigned' && years >= 2) {
        lines.push({ key: 'resignation', amount: daily * 15 * years, law: 'Ley de Prestación Económica por Renuncia Voluntaria (Decreto 592), arts. 2 y 8', notes: ['written_notice', 'cap_minimum_wage'] });
      }
      break;
    case 'hn': {
      const base = (monthly * 14) / 12;
      running('aguinaldo_part', monthly, at(yearOf(end), 1, 1), 'Decreto 112-82');
      running('fourteenth', monthly, since(end, 7, 1), 'Decreto 135-94 y Acuerdo 02-95, art. 9');
      if (fired && months >= 3) {
        lines.push({ key: 'severance', amount: years >= 1 ? base * Math.min(25, years) : (base / 30) * (months >= 6 ? 20 : 10), law: 'Código del Trabajo, arts. 120 y 123', notes: ['cap_months'] });
      }
      if (fired && !job.noticeGiven) lines.push({ key: 'notice', amount: (base / 30) * (months < 3 ? 1 : months < 6 ? 7 : years < 1 ? 14 : years < 2 ? 30 : 60), law: 'Código del Trabajo, arts. 116 y 118', notes: ['notice_if_not_given'] });
      if (job.ending === 'resigned' && years >= 15) lines.push({ key: 'resignation', amount: base * Math.min(25, years) * 0.35, law: 'Código del Trabajo, art. 120 g' });
      break;
    }
    case 'cr':
      running('aguinaldo_part', monthly, since(end, 12, 1), 'Ley 2412');
      if (fired && months >= 3) {
        const count = Math.min(8, Math.max(1, Math.floor(years) + (years % 1 > 0.5 ? 1 : 0)));
        const added = COSTA_RICA_DAYS.slice(0, count).reduce((sum, value) => sum + value, 0);
        const [low, high] = years < 1 ? (months < 6 ? [7, 7] : [14, 14]) : [added, COSTA_RICA_DAYS[count - 1]! * count];
        lines.push({ key: 'severance', amount: daily * low, ...(high > low ? { high: daily * high, notes: ['two_readings'] as PayNote[] } : {}), law: 'Código de Trabajo, art. 29' });
        if (!job.noticeGiven) lines.push({ key: 'notice', amount: daily * (months < 6 ? 7 : years < 1 ? 15 : 30), law: 'Código de Trabajo, art. 28', notes: ['notice_if_not_given'] });
      }
      break;
    case 'pa': {
      const weekly = (monthly * 12) / 52;
      running('decimo', monthly, partida(end)[0], 'Decreto de Gabinete 221 de 1971');
      lines.push({ key: 'seniority', amount: weekly * years, law: 'Código de Trabajo, art. 224', notes: ['indefinite_only'] });
      if (fired) lines.push({ key: 'severance', amount: weekly * (3.4 * Math.min(10, years) + Math.max(0, years - 10)), law: 'Código de Trabajo, art. 225', notes: ['indefinite_only'] });
      break;
    }
    case 'mx':
      running('aguinaldo_part', daily * 15, at(yearOf(end), 1, 1), 'Ley Federal del Trabajo, art. 87', ['minimum']);
      if (fired) lines.push({ key: 'severance', amount: monthly * 3, law: 'Ley Federal del Trabajo, art. 48' });
      // Twelve days a year for whoever is sent away, with reason or without, and for whoever resigns after fifteen years.
      if (job.ending !== 'resigned' || years >= 15) lines.push({ key: 'seniority', amount: 12 * Math.min(daily, MEXICO_SENIORITY.dailyCap) * years, law: 'Ley Federal del Trabajo, arts. 162, 485 y 486', notes: ['cap_minimum_wage'] });
  }

  if (job.vacationLeft && job.vacationLeft > 0) {
    const { law, working } = vacationDays(country, years);
    // El Salvador adds 30 % to the days, and Mexico at least 25 %.
    const more = country === 'sv' ? 0.3 : country === 'mx' ? 0.25 : 0;
    lines.push({ key: more ? 'vacation_extra' : 'vacation', amount: daily * job.vacationLeft * (1 + more), law, notes: working ? ['working_days'] : undefined });
  }
  return lines.filter((line) => line.amount > 0).map((line) => (line.notes ? line : { key: line.key, amount: line.amount, ...(line.high ? { high: line.high } : {}), law: line.law, ...(line.due ? { due: line.due } : {}) }));
}

/** Who a worker goes to, free. A number only where one was read on an official page or in this month's news of one. */
export type Office = { name: string; phone?: string; web?: string };
export const LABOUR_OFFICES: Record<PayCountry, Office> = {
  ni: { name: 'Ministerio del Trabajo (MITRAB)', phone: '2222-2115', web: 'https://www.mitrab.gob.ni' },
  gt: { name: 'Inspección General de Trabajo (MINTRAB)', phone: '1511', web: 'https://seica.mintrabajo.gob.gt' },
  sv: { name: 'Ministerio de Trabajo y Previsión Social', phone: '130', web: 'https://www.mtps.gob.sv' },
  hn: { name: 'Secretaría de Trabajo y Seguridad Social', web: 'https://www.trabajo.gob.hn' },
  cr: { name: 'Ministerio de Trabajo y Seguridad Social', phone: '800-872-2256', web: 'https://www.mtss.go.cr' },
  pa: { name: 'Ministerio de Trabajo y Desarrollo Laboral (MITRADEL)', phone: '6860-5167', web: 'https://www.mitradel.gob.pa' },
  mx: { name: 'PROFEDET', web: 'https://www.gob.mx/profedet' },
};
/** The money people are paid in there, as Yavaya writes it. */
export const PAY_CURRENCY: Record<PayCountry, string> = { ni: 'NIO', gt: 'GTQ', sv: 'USD', hn: 'HNL', cr: 'CRC', pa: 'USD', mx: 'MXN' };
