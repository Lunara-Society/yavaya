import type { BoardView, QuoteView } from '@/server/domains/trade/views';
import type { Results } from '@/server/domains/trade/results';
export type { BoardView, QuoteView, Results };
export type Wanted = BoardView['requests'][number];
export type Mode = 'board' | 'quotes' | 'results';
export type Translate = (es: string, en: string) => string;
export const words =
  (en: boolean): Translate =>
  (es, eng) =>
    en ? eng : es;
// The guest link is rendered on the server, then hydrated by phones in different locales.
export const format = (amount: number, currency: string) => {
  const value = (amount / 100).toFixed(amount % 100 ? 2 : 0).split('.');
  const whole = Number(value[0]).toLocaleString('en-US');
  return (currency === 'NIO' ? 'C$' : currency === 'USD' ? 'US$' : currency + ' ') + whole + (value[1] ? '.' + value[1] : '');
};
/** A day as people here write it. */
export const day = (iso: string, en: boolean) => (en ? iso : iso.split('-').reverse().join('/'));
export function when(iso: string, en: boolean) {
  const stamp = new Date(Date.parse(iso) - 21600000).toISOString();
  const date = en ? stamp.slice(0, 10) : stamp.slice(8, 10) + '/' + stamp.slice(5, 7) + '/' + stamp.slice(0, 4);
  return date + ' · ' + stamp.slice(11, 16) + (en ? ' (UTC−6)' : ', hora de Centroamérica');
}
export const today = () => new Date(Date.now() - 21600000).toISOString().slice(0, 10);
export const states = (t: Translate) => ({
  pending: t('En espera', 'Pending'),
  changes: t('Cambio solicitado', 'Changes requested'),
  accepted: t('Aceptada', 'Accepted'),
  scheduled: t('Programada', 'Scheduled'),
  delivered: t('Por confirmar', 'Awaiting confirmation'),
  confirmed: t('Venta confirmada', 'Sale confirmed'),
  declined: t('Cerrada', 'Closed'),
  withdrawn: t('Retirada', 'Withdrawn'),
});
export const lineKinds = (t: Translate) => ({
  product: t('Producto', 'Product'),
  material: t('Material', 'Material'),
  labor: t('Mano de obra', 'Labor'),
});
export type Send = (command: Record<string, unknown>, files?: File[]) => Promise<void>;
export async function post(command: Record<string, unknown>, files?: File[]) {
  const headers: Record<string, string> = { 'x-yavaya-trade': '1' };
  let body: FormData | string;
  if (files?.length) {
    body = new FormData();
    body.append('command', JSON.stringify(command));
    for (const photo of files) body.append('photos', photo);
  } else {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(command);
  }
  const r = await fetch('/api/trade', { method: 'POST', headers, body });
  return await r.json();
}
