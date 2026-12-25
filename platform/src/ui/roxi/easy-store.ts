import { isPayCountry, type PayCountry } from '@/server/domains/roxi/guides/pay';

/**
 * The simple screen as somebody prepared it (docs/roxi/EASY.md): a name, a country and up to four people to call. It lives
 * on the telephone and nowhere else. To go to another telephone it travels after the "#" of a link, which a browser never
 * sends to anybody, and there it is looked at before it is kept: whoever changes a number would take the call.
 */
export type EasyPerson = { name: string; phone: string; via: 'call' | 'whatsapp'; /** Only here: a photo is too long for a link. */ photo?: string };
export type Easy = { name: string; country?: PayCountry; people: EasyPerson[] };
export const EASY_PEOPLE = 4;
const [LONGEST_NAME, SHORTEST_PHONE, LONGEST_PHONE, LONGEST_LINK] = [30, 3, 15, 1500];
const KEY = 'yavaya-facil-1';
export const EASY_HASH = 'para';

/** Everything but digits. Matches the "+", "-" and " " of "+505 8888-0000"; rejects digits. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CD */
const NOT_A_DIGIT = /\D/g;
/** What no name has. Matches "<" and a line break; rejects "María José". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5B%5Cp%7BC%7D%3C%3E%5D */
const NOT_A_NAME = /[\p{C}<>]/gu;

export const cleanName = (value: unknown): string => (typeof value === 'string' ? value.replace(NOT_A_NAME, ' ').trim().slice(0, LONGEST_NAME) : '');
/** "+505 8888-0000" → "+50588880000". Empty when it cannot be a telephone. */
export function cleanPhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  const digits = value.replace(NOT_A_DIGIT, '');
  return digits.length < SHORTEST_PHONE || digits.length > LONGEST_PHONE ? '' : `${value.trim().startsWith('+') ? '+' : ''}${digits}`;
}

const DIAL: Record<PayCountry, string> = { ni: '505', gt: '502', sv: '503', hn: '504', cr: '506', pa: '507', mx: '52' };
/** How long a number is inside each country; anything longer already carries its country. */
const INSIDE: Record<PayCountry, number> = { ni: 8, gt: 8, sv: 8, hn: 8, cr: 8, pa: 8, mx: 10 };
/** WhatsApp only knows numbers with their country. Null when it is not known which one it is. */
export function whatsappOf(phone: string, country: PayCountry | undefined): string | null {
  const digits = phone.replace(NOT_A_DIGIT, '');
  if (phone.startsWith('+') || (country && digits.length > INSIDE[country])) return digits;
  return country ? `${DIAL[country]}${digits}` : null;
}
export const hrefOf = ({ phone, via }: EasyPerson, country: PayCountry | undefined): string => {
  const whatsapp = via === 'whatsapp' ? whatsappOf(phone, country) : null;
  return whatsapp ? `https://wa.me/${whatsapp}` : `tel:${phone}`;
};

/** Whatever comes from a link or from an old copy, made into a screen that works, or nothing. */
export function tidyEasy(value: unknown): Easy | null {
  if (typeof value !== 'object' || value === null) return null;
  const { name, country, people } = value as Record<string, unknown>;
  if (!Array.isArray(people)) return null;
  const known = people.slice(0, EASY_PEOPLE).flatMap((one: unknown): EasyPerson[] => {
    if (typeof one !== 'object' || one === null) return [];
    const { name: called, phone, via, photo } = one as Record<string, unknown>;
    const [who, number] = [cleanName(called), cleanPhone(phone)];
    return who && number ? [{ name: who, phone: number, via: via === 'whatsapp' ? 'whatsapp' : 'call', ...(typeof photo === 'string' && photo.startsWith('data:image/jpeg;base64,') ? { photo } : {}) }] : [];
  });
  return { name: cleanName(name), ...(isPayCountry(country) ? { country } : {}), people: known };
}

export function keptEasy(): Easy | null {
  try { return tidyEasy(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return null; }
}
/** False when the telephone has no room for it: with photos it weighs. */
export function keepEasy(easy: Easy): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(easy)); return true; } catch { return false; }
}

/** For the end of a link: names and numbers, without photos. */
export function packEasy({ name, country, people }: Easy): string {
  const bytes = new TextEncoder().encode(JSON.stringify([name, country ?? '', ...people.map((one) => [one.name, one.phone, one.via === 'whatsapp' ? 1 : 0])]));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
export function unpackEasy(packed: string): Easy | null {
  if (!packed || packed.length > LONGEST_LINK) return null;
  try {
    const [name, country, ...people] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(packed.replaceAll('-', '+').replaceAll('_', '/')), (one) => one.charCodeAt(0)))) as unknown[];
    const easy = tidyEasy({ name, country, people: people.map((one) => (Array.isArray(one) ? { name: one[0], phone: one[1], via: one[2] === 1 ? 'whatsapp' : 'call' } : null)) });
    return easy && easy.people.length ? easy : null;
  } catch { return null; }
}

/** A face for a button: square, small, and drawn again so that where it was taken stays behind. */
const FACE = 240;
export async function faceOf(file: File): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = FACE; canvas.height = FACE;
    // The face is nearer the top of a standing photo than its middle.
    canvas.getContext('2d')?.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 3, side, side, 0, 0, FACE, FACE);
    bitmap.close();
    const photo = canvas.toDataURL('image/jpeg', 0.8);
    return photo.startsWith('data:image/jpeg') ? photo : null;
  } catch { return null; }
}
