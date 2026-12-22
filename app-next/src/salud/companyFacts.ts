/** What the server answers about company (platform/src/server/domains/company/service.ts), and how its moments are said. */
export type Companion = {
  id: string; name: string; yayId: string; since: string; phoneVerified: boolean; gender: string | null; kinds: string[]; skills: string[];
  pay: string; priceText: string | null; about: string | null; town: string; times: number; thanks: number;
};
export type OwnCompanion = Companion & { active: boolean; placeCode: string; phone: string };
export type CompanyItem = {
  id: string; role: 'asked' | 'companion'; forWhom: string; kind: string; needs: string[]; town: string; startsAt: string; hours: number; canPay: boolean;
  status: 'open' | 'matched' | 'here' | 'done' | 'cancelled' | 'missed'; hereAt: string | null; endedAt: string | null;
  update: { key: string; at: string } | null; thanked: boolean;
  companion: (Companion & { phone: string | null }) | null; offers: Companion[]; code: string | null; follow: string | null;
  person: { name: string; place: string; note: string; phone: string } | null;
};
export type OpenRequest = { id: string; kind: string; needs: string[]; prefers: string; town: string; startsAt: string; hours: number; canPay: boolean; offered: boolean; allowed: boolean };
export type CompanyState = { available: boolean; waiting: number; me: OwnCompanion | null; mine: CompanyItem[]; open: OpenRequest[] };

const DAY_MS = 86_400_000;
const dayOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** "hoy", "mañana" or "jueves 24 de diciembre". */
export function dayWords(date: Date, now = new Date()): string {
  const days = Math.round((dayOf(date) - dayOf(now)) / DAY_MS);
  if (days === 0) return 'hoy';
  if (days === 1) return 'mañana';
  if (days === -1) return 'ayer';
  return date.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** "7:30 a. m.", as people say the hour here. Its spaces do not let a line break inside it. */
export function hourWords(date: Date): string {
  const hour = date.getHours();
  const half = hour < 12 ? 'a.\u00a0m.' : 'p.\u00a0m.';
  return `${hour % 12 || 12}:${String(date.getMinutes()).padStart(2, '0')}\u00a0${half}`;
}

export const momentWords = (iso: string, now = new Date()): string => {
  const date = new Date(iso);
  const day = dayWords(date, now);
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${hourWords(date)}`;
};

/** The next days a visit can be asked for, named so nobody has to work out a date. */
export const daysAhead = (count: number, now = new Date()): Date[] => Array.from({ length: count }, (_, i) => new Date(dayOf(now) + i * DAY_MS + DAY_MS / 2));
