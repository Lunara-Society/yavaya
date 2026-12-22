/** Medicines and appointments, as they are kept on the phone (Care.tsx), and what they mean today. */
export type Medicine = { id: string; name: string; dose: string; times: string[] };
export type Visit = { id: string; what: string; place: string; at: string };
export type CareBook = {
  medicines: Medicine[];
  visits: Visit[];
  /** What was taken: the day, then "medicine@hour", then the hour it was marked. */
  taken: Record<string, Record<string, string>>;
};
export type Dose = { key: string; medicine: Medicine; time: string; takenAt: string | null; state: 'taken' | 'late' | 'coming' };

export const EMPTY_BOOK: CareBook = { medicines: [], visits: [], taken: {} };
const HOUR = 60;
/** After this many minutes a dose that nobody marked is late rather than due. */
const LATE_AFTER = 60;
/** Days of what was taken that are kept: enough to answer a doctor, not a diary. */
const DAYS_KEPT = 60;

const two = (n: number) => String(n).padStart(2, '0');
export const dayKey = (date: Date): string => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
export const clock = (date: Date): string => `${two(date.getHours())}:${two(date.getMinutes())}`;
export const minutesOf = (time: string): number => { const [hour = '0', minute = '0'] = time.split(':'); return Number(hour) * HOUR + Number(minute); };
export const timeOf = (minutes: number): string => `${two(Math.floor(minutes / HOUR))}:${two(minutes % HOUR)}`;

/** An hour as it is said: "8:00 a. m.", "12:30 p. m." Its spaces do not let a line break inside it. */
export function hourWords(time: string): string {
  const minutes = minutesOf(time);
  const hour = Math.floor(minutes / HOUR);
  return `${hour % 12 === 0 ? 12 : hour % 12}:${two(minutes % HOUR)}\u00a0${hour < 12 ? 'a.\u00a0m.' : 'p.\u00a0m.'}`;
}

/** Today's doses in order, and how each one stands. */
export function dosesFor(book: CareBook, now: Date): Dose[] {
  const taken = book.taken[dayKey(now)] ?? {};
  const minute = minutesOf(clock(now));
  return book.medicines
    .flatMap((medicine) => medicine.times.map((time) => ({ medicine, time, key: `${medicine.id}@${time}` })))
    .sort((a, b) => minutesOf(a.time) - minutesOf(b.time))
    .map((dose) => {
      const takenAt = taken[dose.key] ?? null;
      const late = minute - minutesOf(dose.time) > LATE_AFTER;
      return { ...dose, takenAt, state: takenAt ? 'taken' : late ? 'late' : 'coming' };
    });
}

/** Marks a dose as taken now, or takes the mark away, and lets old days go. */
export function markDose(book: CareBook, key: string, now: Date): CareBook {
  const day = dayKey(now);
  const { [key]: was, ...others } = book.taken[day] ?? {};
  const today = was ? others : { ...others, [key]: clock(now) };
  const oldest = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - DAYS_KEPT));
  const kept = Object.fromEntries(Object.entries(book.taken).filter(([date]) => date >= oldest));
  return { ...book, taken: { ...kept, [day]: today } };
}

/** Appointments still ahead, the nearest first. One stays until two hours after it began. */
const STAYS_MS = 2 * HOUR * HOUR * 1000;
export const visitsAhead = (book: CareBook, now: Date): Visit[] => book.visits.filter((visit) => new Date(visit.at).getTime() + STAYS_MS > now.getTime()).sort((a, b) => a.at.localeCompare(b.at));
