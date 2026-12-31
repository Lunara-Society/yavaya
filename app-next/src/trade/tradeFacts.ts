export const categories: Record<string, string> = {
  vehicles: 'Vehículos',
  real_estate: 'Inmuebles',
  electronics: 'Electrónica',
  services: 'Servicios',
  fashion: 'Moda',
  home: 'Hogar',
  sports: 'Deportes',
  classifieds: 'Otros',
};
export const kinds = { product: 'Producto', material: 'Material', labor: 'Mano de obra' };
export const states = {
  pending: 'En espera',
  changes: 'Cambios solicitados',
  accepted: 'Aceptada',
  scheduled: 'Programada',
  delivered: 'Por confirmar',
  confirmed: 'Venta confirmada',
  declined: 'Cerrada',
  withdrawn: 'Retirada',
};
export const options = (values: Record<string, string>) => Object.entries(values).map(([value, label]) => ({ value, label }));
export const codes = (values: string[]) => Array.from(new Set(values), (value) => ({ value, label: value }));
export type Wanted = {
  id: string;
  own: boolean;
  open: boolean;
  category: string;
  title: string;
  details: string;
  budgetMinor: number | null;
  town: string;
  currency: string;
  expiresAt: string;
};
export type Line = { kind: keyof typeof kinds; name: string; quantity: number; unitMinor: number };
export type Draft = { kind: Line['kind']; name: string; quantity: string; price: string };
export type Quote = {
  id: string;
  requestId: string | null;
  seller: boolean;
  name: string;
  yay: string;
  verified: boolean;
  score: number;
  state: keyof typeof states;
  expired: boolean;
  feedback: string;
  whatsapp: string | null;
  share: string | null;
  photos: string[];
  title: string;
  description: string;
  currency: string;
  totalMinor: number;
  revision: number;
  delivery: string;
  expiresAt: string;
  scheduledAt: string | null;
  lines: Line[];
};
export type Board = { offers: Quote[]; requests: Wanted[]; more: boolean; hasPhone: boolean };
export type Report = {
  days: number;
  profile: number;
  views: number;
  whatsapp: number;
  accepted: number;
  sales: number;
  quotes: number;
  orders: number;
  meetings: number;
  revenue: { currency: string; minor: number }[];
  repeat: number;
  top: { name: string; quantity: number }[];
  products: { title: string; views: number; clicks: number }[];
  town: string | null;
  demand: { category: string; current: number; previous: number | null }[];
};
export type Edit = { kind: 'request' } | { kind: 'compose'; request?: Wanted; quote?: Quote };
export const stamp = (iso: string) =>
  new Date(iso).toLocaleString('es-NI', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const money = (minor: number, currency: string) =>
  currency +
  ' ' +
  (minor / 100).toLocaleString('es-NI', { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 });
export const day = (add = 0) => new Date(Date.now() + 86400000 * add - 21600000).toISOString().slice(0, 10);
export function priceOf(raw: string) {
  const text = raw.trim();
  if (!/^(?:\d{1,10}|\d{1,3}(?:,\d{3})+)(?:[.]\d{1,2})?$|^\d{1,10},\d{2}$/.test(text)) return 0;
  const [whole, fraction = ''] = (/^\d+,\d{2}$/.test(text) ? text.replace(',', '.') : text.replace(/,/g, '')).split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return amount <= 99_999_999_999 ? amount : 0;
}
export function sumLines(items: Draft[]) {
  let value = 0;
  for (const row of items) {
    const amount = priceOf(row.price);
    if (!amount || !/^[1-9]\d{0,3}$/.test(row.quantity)) return 0;
    value += amount * Number(row.quantity);
  }
  return value <= 99_999_999_999 ? value : 0;
}
export function validDay(d: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
}
export function appointment(d: string, time: string, latest: string, now = Date.now()) {
  if (!validDay(d) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const when = new Date(d + 'T' + time + ':00');
  if (
    !Number.isFinite(when.getTime()) ||
    when.getTime() <= now ||
    when.getTime() >= Date.parse(latest + 'T00:00:00-06:00') + 86400000
  )
    return null;
  return when.toISOString();
}
export function forRequest(offers: Quote[], wanted: Wanted) {
  return offers
    .filter((q) => q.requestId === wanted.id)
    .sort((a, b) => Number(!available(a)) - Number(!available(b)) || a.totalMinor - b.totalMinor);
}
export const available = (q: Quote) => !q.expired && (q.state === 'pending' || q.state === 'changes');
export const order = (q: Quote) => ['accepted', 'scheduled', 'delivered', 'confirmed'].includes(q.state);
