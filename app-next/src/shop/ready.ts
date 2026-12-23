import { DESCRIPTION_MAX, TITLE_MAX, type PastedListing } from './paste.ts';

/**
 * A listing that is ready and only needs its owner's yes. Somebody saw it for sale elsewhere and prepared it; the seller gets a
 * link, checks it, adds their own photos and publishes it in their own name. What it says travels after the "#" of the link,
 * the part a browser never sends: Yavaya knows nothing of it until the seller publishes. The website reads the same link
 * (platform/src/ui/mercadito/ready.ts): change both together.
 */
export const READY_PATH = '/mercadito/listo';
/** Messages cut long links: this much of a description is enough to recognise it, and the seller writes the rest. */
const SAID_MAX = 600;
const KEYS = { title: 't', price: 'p', currency: 'm', category: 'c', condition: 'e', description: 'd' } as const;
type Key = keyof typeof KEYS;
/** Only digits, as readPasted writes a price. Matches "4500"; rejects "4,500" and "". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B1%2C10%7D%24 */
const PRICE = /^\d{1,10}$/;
/** A money's code, or "$" when the ad says only that. Matches "NIO"; rejects "nio". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%3F%3A%5BA-Z%5D%7B3%7D%7C%5C%24%29%24 */
const MONEY = /^(?:[A-Z]{3}|\$)$/;
/** A key of ours, as "home" or "like_new". Rejects "<b>". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Ba-z_%5D%7B1%2C24%7D%24 */
const WORD = /^[a-z_]{1,24}$/;
/** An address inside the text: it would lead away from Yavaya. Matches "https://x.com/a" and "www.x.com"; leaves "sin uso". Tester: https://regex101.com/?flavor=javascript&flags=gi&regex=%28%3F%3Ahttps%3F%3A%5C%2F%5C%2F%7Cwww%5C.%29%5CS%2B */
const ADDRESS = /(?:https?:\/\/|www\.)\S+/gi;
const fits: Record<Key, (value: string) => string> = {
  title: (value) => value.replace(ADDRESS, '').trim().slice(0, TITLE_MAX),
  description: (value) => value.replace(ADDRESS, '').trim().slice(0, Math.min(SAID_MAX, DESCRIPTION_MAX)),
  price: (value) => (PRICE.test(value) ? value : ''),
  currency: (value) => (MONEY.test(value) ? value : ''),
  category: (value) => (WORD.test(value) ? value : ''),
  condition: (value) => (WORD.test(value) ? value : ''),
};

/**
 * What a picture of a screen has around an ad: the hour, the buttons, how long ago it was put. Each is a whole line. Matches "10:23",
 * "Enviar mensaje", "Publicado hace 2 días en Masaya", "Message seller"; leaves "Mesa de madera" and "Se entrega en Masaya".
 * Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%28%3F%3A%5Cd%7B1%2C2%7D%3A%5Cd%7B2%7D.%2A%7C%5B%5E%5Cp%7BL%7D%5Cp%7BN%7D%5D%2A%7C%5Cd%7B1%2C3%7D%25%29%24
 */
const AROUND = /^(?:\d{1,2}:\d{2}.*|[^\p{L}\p{N}]*|\d{1,3}\s*%?|marketplace|facebook|(?:enviar|mandar)(?:\s+(?:un\s+)?mensaje.*)?|mensaje|guardar|guardado|compartir|alertas?|ver m[aá]s|detalles|descripci[oó]n|informaci[oó]n del vendedor|hola,? ¿?(?:sigue|todav[ií]a).*|(?:publicado|se public[oó]).*|send|message(?: seller)?|save|share|details|description|seller (?:information|details)|see more|listed .*|is this (?:still )?available.*)$/iu;
/** The ad itself, out of everything a picture of the screen says. */
export const fromPicture = (said: string): string => said.split('\n').map((line) => line.trim()).filter((line) => !AROUND.test(line)).join('\n');

export function readyLink(site: string, listing: PastedListing): string {
  const said = new URLSearchParams();
  (Object.keys(KEYS) as Key[]).forEach((key) => { const value = fits[key](listing[key] ?? ''); if (value) said.set(KEYS[key], value); });
  return `${site}${READY_PATH}#${said.toString()}`;
}

/** What a link says, or null when it says nothing that can be sold. */
export function readReady(hash: string): Record<string, string> | null {
  const said = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const found = Object.fromEntries((Object.keys(KEYS) as Key[]).map((key) => [key, fits[key](said.get(KEYS[key]) ?? '')] as const).filter(([, value]) => value));
  return found.title ? found : null;
}

/** Where a link goes, for whoever reads it: "yavaya.lat/mercadito/listo", without what it carries. */
export const shortLink = (link: string): string => link.split('#')[0]!.split('://').at(-1)!;
