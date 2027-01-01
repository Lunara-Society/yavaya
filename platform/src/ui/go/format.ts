import { formatPrice } from '@/ui/mercadito/format';

/** Minor units to a price, written as in the rest of the site ("C$30"). Used on both server and client. */
export const money = (minor: number, currency: string): string => formatPrice(minor, currency, 'es');

/** Minor units back to what a person types in a price field. */
export function moneyInput(minor: number): string {
  return (minor / 100).toFixed(2);
}

export function waLink(e164: string, text?: string): string {
  return `https://wa.me/${e164.replace(/^\+/, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
