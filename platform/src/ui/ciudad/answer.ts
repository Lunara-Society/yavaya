import type { HouseKey } from '@/ui/plaza/houses';

/** What the one box of the home page is answered (server/domains/discovery/at-once.ts), already in the words of whoever asks. */
export type AnswerLink = { label: string; href: string };
export type AnswerThing = { title: string; detail: string; href: string; image?: string };
export type Answer = {
  /** Somebody may be in danger: this is all there is, and nothing for sale beside it. */
  urgent?: true;
  /** What Roxi says to it. `small`: where it comes from. */
  says?: { lines: string[]; tone?: 'stop' | 'care'; rows?: Array<{ label: string; amount: string }>; small?: string; phones?: Array<{ label: string; number: string }>; everywhere?: string[]; links: AnswerLink[]; /** Other ways to ask the same. */ chips: string[] };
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
