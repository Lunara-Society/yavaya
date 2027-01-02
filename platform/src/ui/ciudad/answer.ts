import type { HouseKey } from '@/ui/plaza/houses';

/** What the one box of the home page is answered (server/domains/discovery/at-once.ts), already in the words of whoever asks. */
export type AnswerLink = { label: string; href: string };
export type AnswerThing = { title: string; detail: string; href: string; image?: string };
export type Answer = {
  /** Somebody may be in danger: this is all there is, and nothing for sale beside it. */
  urgent?: true;
  /** What was understood of the sentence besides its subject: the place, the money, the day (server/domains/discovery/details.ts). Said back, so that whoever reads it sees at once what was taken wrong. */
  understood?: string[];
  /** What decides, known or not. Without an amount nobody has said it, and it is shown as what is missing: never left out, and never guessed. */
  facts?: { rows: Array<{ label: string; amount?: string }>; small?: string };
  /** What Roxi says to it. `small`: where it comes from. `share`: how long its bar is, from 0 to 1. `adds`: she asks for a detail, and a chip goes at the end of what they wrote. */
  says?: { lines: string[]; adds?: true; tone?: 'stop' | 'care'; rows?: Array<{ label: string; amount: string; share?: number; gold?: boolean }>; small?: string; phones?: Array<{ label: string; number: string }>; everywhere?: string[]; links: AnswerLink[]; /** Other ways to ask the same. */ chips: string[] };
  /** A guide of hers, when what they wrote is near one. */
  guide?: AnswerLink;
  /** It is something that she does with them, on her own page. */
  hers?: true;
  /** A page that is for exactly this. */
  door?: AnswerLink & { house?: HouseKey };
  /** What people have published, by district. `see`: the same search in that district. */
  found: Array<{ house: HouseKey; name: string; things: AnswerThing[]; see?: string }>;
  /** When what was found is not exactly what they asked for: which part was given up. Never left out. */
  note?: string;
  /** Nobody has published anything like it. `wanted`: the thing itself, to ask for it. */
  none?: string;
  wanted?: string;
};
