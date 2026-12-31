import type { Told } from '@/server/domains/roxi/writing/talk';
import type { Checked, Sign } from '@/server/domains/roxi/writing/scam';
import type { Again } from '@/server/domains/roxi/writing/read';
import type { Locale } from '@/i18n/config';
import type { SumKind } from '@/server/domains/roxi/guides/sum-kinds';
import type { Group } from '@/server/domains/roxi/school/lesson';
import type { AdSlot } from '@/server/domains/roxi/writing/ad';
import type { BookQuestion } from '@/server/domains/roxi/writing/notebook';
import type { Slot } from '@/server/domains/roxi/writing/sums-in-words';
import { writingEn } from './en';
import { writingEs } from './es';

type Lines = readonly string[];
/** What Roxi says when somebody writes to her (docs/roxi/WRITING.md). Short, warm, and never more than she knows. */
export type WritingWords = {
  ui: Record<'title' | 'lead' | 'placeholder' | 'send' | 'you' | 'thinking' | 'clear' | 'private' | 'happens' | 'failed' | 'again' | 'tooMany' | 'program' | 'guides' | 'openPaper' | 'call' | 'talk' | 'listening' | 'stop' | 'hear' | 'quiet' | 'blocked' | 'unheard' | 'voices' | 'free' | 'freeLead' | 'example' | 'press' | 'close' | 'see' | 'install' | 'installApple', string>;
  ask: Record<Slot, string>;
  asked: Record<SumKind | 'again' | 'guess' | 'byDay', string>;
  used: Record<'with' | 'wrong' | 'askVacation' | 'noSum', string>;
  /** `aloud`: what can be said to her with free hands; each one of them works (roxi-writing.test.ts). */
  say: Record<'aloud' | 'hello' | 'thanks' | 'bye' | 'ok' | 'other' | 'who' | 'can_do' | 'yavaya' | 'tokens' | 'my_ads' | 'human' | 'humanHere' | 'weather' | 'news' | 'health' | 'my_account' | 'sorry' | 'asks_seller' | 'no_shop' | 'legal' | 'stop' | 'lost' | 'choose' | 'noVoice' | 'noPhoto', Lines> & { somethingElse: string; today: (day: string) => string; now: (hour: string) => string };
  danger: Record<'self_harm' | 'violence' | 'emergency', Lines> & Record<'police' | 'ambulance' | 'violeta' | 'professionals', string>;
  guide: Record<'askCountry' | 'more' | 'calculate', string> & { noFacts: (country: string) => string };
  paper: { ready: (title: string) => string; how: string; amount: (amount: string) => string };
  search: Record<'button' | 'care' | 'lawyers' | 'account' | 'leave' | 'mine' | 'about' | 'noAnimals' | 'noneNext' | 'see' | 'noWork' | 'services' | 'openServices' | 'what' | 'elsewhere', string> & { respelled: (from: string, to: string) => string; anyPrice: (place: string | null) => string; closest: (place: string | null) => string; found: (n: number, place: string | null) => string; foundAll: (place: string | null) => string; none: (query: string, place: string | null) => string };
  price: { range: (low: string, high: string, n: number) => string; middle: (median: string) => string; few: string };
  /** What they have on a day (reply-agenda.ts). */
  agenda: Record<'today' | 'tomorrow' | 'all' | 'next' | 'how', string> & { none: Record<'today' | 'tomorrow' | 'all', string> };
  remind: Record<'title' | 'when' | 'sure' | 'once' | 'yes' | 'no' | 'account' | 'calendar', string> & { at: (day: string, time: string) => string; line: (title: string, when: string) => string; saved: (when: string) => string; repeat: Record<'none' | Again, string> };
  memory: Record<'ask' | 'what' | 'account' | 'here' | 'know' | 'found' | 'nothing' | 'reminders' | 'forget' | 'page' | 'join' | 'enter', string> & { saved: (text: string) => string; private: (n: number) => string };
  /** A message that they were sent, read for its signs (scam.ts). */
  scam: Record<'sent' | 'ask' | 'title' | 'doTitle' | 'question' | 'alarm' | 'paid' | 'tell' | 'warn' | 'shield', string> & { /** Others brought the same one (shield.ts), and what they said that it asks for. */ crowd: Record<'some' | 'many' | 'money' | 'code', string>; says: Record<Checked['level'], readonly string[]>; sign: Record<Sign, string>; told: Record<Told, string>; then: Record<Told, readonly string[]>; steps: Record<'general' | Extract<Sign, 'code' | 'secret' | 'new_number' | 'prize' | 'parcel' | 'job' | 'loan' | 'unseen' | 'threat' | 'problem'>, string>; site: (host: string) => string };
  /** The shopping list: what she says of it, and its page. */
  list: Record<'title' | 'lead' | 'open' | 'more' | 'empty' | 'emptied' | 'tidied' | 'priced' | 'here' | 'add' | 'placeholder' | 'left' | 'done' | 'share' | 'tidy' | 'usual' | 'read' | 'total' | 'spent' | 'price' | 'remove' | 'offline' | 'kept' | 'keptHere' | 'all' | 'talk' | 'stop' | 'listening', string>
    & Record<'added' | 'got' | 'took' | 'missed' | 'sum' | 'put', (what: string) => string> & { count: (left: number) => string };
  /** How she receives a member. */
  hello: Record<'plain' | 'today' | 'ask', string> & { named: (name: string) => string; at: (title: string, time: string) => string };
  /** Writing an ad with somebody. `sells`, `rents`, `offers`: how the ad itself begins, in the seller's voice. */
  ad: Record<'later' | 'nothing' | 'howMuch' | 'noSimilar' | 'ready' | 'yours' | 'fix' | 'open' | 'noPrice' | 'refused', string> & { ask: Record<AdSlot, string>; similar: (low: string, high: string) => string } & Record<'soFar' | 'forRent' | 'sells' | 'rents' | 'offers' | 'condition' | 'per' | 'at', (what: string) => string>;
  /** The notebook of whoever sells. */
  book: Record<'ask' | 'amount' | 'total' | 'who' | 'saved' | 'page' | 'account' | 'here' | 'owes' | 'nobodyOwes' | 'iOweNothing' | 'remind' | 'notProfit' | 'today' | 'which' | 'goes', string>
    & Record<'sale' | 'stock' | 'expense' | 'iOwe' | 'iPaid' | 'cost' | 'soldToday' | 'inAll' | 'iOweInAll' | 'newName' | 'notThere' | 'settled', (value: string) => string>
    & Record<'owed' | 'paid' | 'iOweTo' | 'iPaidTo' | 'wouldOwe' | 'wouldLeave' | 'nowOwes' | 'remindWords', (who: string, amount: string) => string>
    & { period: Record<Extract<BookQuestion, { ask: 'sums' }>['period'], string>; rows: Record<'sales' | 'stock' | 'expenses' | 'gross' | 'cash', string>; empty: (period: string) => string };
  /** "Avisame cuando aparezca una refri." */
  watch: Record<'offer' | 'sure' | 'yes' | 'saved' | 'what' | 'account' | 'here', string> & { line: (query: string, place: string | null, most: string | null) => string; job: string };
  mine: Record<'list' | 'none' | 'sell', string>;
  /** What a teacher taught her (docs/roxi/SCHOOL.md), and the page that shows it. */
  lesson: Record<'again' | 'skip' | 'made' | 'another' | 'restart' | 'left' | 'note' | 'which' | 'or' | 'copy' | 'copied' | 'share' | 'label', string> & { begin: (questions: number) => string; step: (one: number, of: number) => string } & Record<'example' | 'read', (what: string) => string>
    & { page: Record<'title' | 'lead' | 'link' | 'other' | 'talk' | 'search' | 'find' | 'none' | 'before' | 'after' | 'all', string> & { more: (n: number) => string }; groups: Record<Group, string> };
  /** Her brain (docs/roxi/BRAIN.md): what is said around an answer that an AI wrote. */
  /** Without signal (docs/roxi/AWAY.md). */
  away: Record<'lead' | 'note' | 'needs' | 'list' | 'lost' | 'keep' | 'keepLead' | 'keeping' | 'kept' | 'drop' | 'failed', string>;
  mind: Record<'who' | 'note' | 'photo' | 'photoSent' | 'photoFailed' | 'private', string> & Record<'tired' | 'noPhoto', Lines> & { understood: (what: string) => string };
};

const WRITING: Record<Locale, WritingWords> = { es: writingEs, en: writingEn };
/** Spanish is the fallback, never English. */
export const writingWords = (locale: Locale): WritingWords => WRITING[locale] ?? writingEs;
