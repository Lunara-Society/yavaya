import 'server-only';
import { eq } from 'drizzle-orm';
import type { Database, Executor } from '@/server/db/client';
import { users } from '@/server/db/schema';
import type { Locale } from '@/i18n/config';
import { guidesContent } from '@/i18n/guides';
import type { Translator } from '@/i18n';
import { inMemberZone, memberDay } from '@/ui/roxi/member-time';
import { itemsAvailable, listItems, type ItemView } from './items';
import type { GuideId } from './guides/library';
import { roxiPlatformStatus } from './status';
import { memberClock, memberPlace } from './world';

/**
 * The first twenty seconds.
 *
 * Read in November and December 2026: nearly everybody opens with "hola" or
 * "¿en qué puedes ayudarme?", Roxi answered with a list of districts, and
 * they left within seconds. So the server hands her one real thing to begin
 * with: what the member left for today, what they are working towards, what
 * the calendar brings in their country, or something small to try. It is
 * chosen here, by rules, without a model and without a cost.
 *
 * It travels inside `platform_status`, which the website and the installed
 * apps already pass to her, so nobody has to update anything. Private things
 * are never in it (docs/roxi/MEMORY.md), and neither is money that is owed.
 */
const DAY_MS = 86_400_000;
/** A member this new is shown something to try, and not their own empty lists. */
const NEW_DAYS = 7;

type Season = { from: readonly [month: number, day: number]; to: readonly [month: number, day: number]; countries: readonly string[]; guide: GuideId; why: string };
/** When the calendar itself is the reason to ask. The dates are those of the laws in guides/pay.ts. */
export const SEASONS: readonly Season[] = [
  { from: [12, 1], to: [12, 24], countries: ['ni', 'gt', 'sv', 'hn', 'cr', 'mx'], guide: 'year_end_pay', why: 'The aguinaldo is paid these days in their country.' },
  { from: [1, 10], to: [1, 31], countries: ['sv'], guide: 'year_end_pay', why: 'The Quincena 25 is paid between 15 and 25 January.' },
  { from: [1, 10], to: [1, 31], countries: ['gt'], guide: 'year_end_pay', why: 'The second half of the aguinaldo is paid in January.' },
  { from: [6, 15], to: [7, 15], countries: ['gt', 'hn'], guide: 'year_end_pay', why: 'The Bono 14, or fourteenth month, is paid these days.' },
  { from: [4, 8], to: [4, 15], countries: ['pa'], guide: 'year_end_pay', why: 'A part of the décimo is paid by 15 April.' },
  { from: [8, 8], to: [8, 15], countries: ['pa'], guide: 'year_end_pay', why: 'A part of the décimo is paid by 15 August.' },
  { from: [12, 8], to: [12, 15], countries: ['pa'], guide: 'year_end_pay', why: 'A part of the décimo is paid by 15 December.' },
  { from: [9, 1], to: [11, 15], countries: ['ni', 'gt', 'sv', 'hn', 'cr', 'pa', 'bz', 'mx'], guide: 'storm', why: 'These are the months of storms and floods.' },
];

/** Things anybody can use today, one for each day, so that she does not begin the same way twice. */
const SMALL: readonly GuideId[] = ['sell', 'cook', 'scam_check', 'savings_goal', 'pricing', 'papers_id', 'write_message', 'power_bill', 'cv', 'loan_cost', 'english', 'organize_day'];

const at = (today: string): [number, number] => [Number(today.slice(5, 7)), Number(today.slice(8, 10))];
const before = (a: readonly [number, number], b: readonly [number, number]): boolean => a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]);
export const seasonFor = (country: string | undefined, today: string): Season | undefined => SEASONS.find((season) => country !== undefined && season.countries.includes(country) && before(season.from, at(today)) && before(at(today), season.to));

export type OpeningFacts = { items: readonly ItemView[]; today: string; timeZone: string; country?: string; isNew: boolean; locale: Locale; now: Date };

/** One thing, the most their own first. The words are for the model; what the member wrote is quoted as theirs. */
export function chooseOpening(facts: OpeningFacts): { why: string; guide?: GuideId } {
  const open = facts.items.filter((item) => !item.private && !item.done);
  const quoted = (item: ItemView) => `"${item.title.slice(0, 120)}"`;
  const reminder = open.find((item) => item.kind === 'reminder' && item.dueAt && memberDay(item.dueAt, facts.timeZone) === facts.today && item.dueAt.getTime() > facts.now.getTime());
  if (reminder) return { why: `They have a reminder today at ${inMemberZone(reminder.dueAt!, 'en-GB', facts.timeZone, { hour: '2-digit', minute: '2-digit' })}: ${quoted(reminder)}. Ask if they want a hand with it.` };
  const tasks = open.filter((item) => item.kind === 'task' && item.day === facts.today);
  if (tasks.length) return { why: `They have ${tasks.length} task(s) left for today, first ${quoted(tasks[0]!)}. Offer to start with that one.`, guide: 'organize_day' };
  const mission = open.find((item) => item.kind === 'mission' && item.steps?.some((step) => !step.done));
  if (mission) return { why: `They are in the middle of ${quoted(mission)}. The next step is "${mission.steps!.find((step) => !step.done)!.text.slice(0, 120)}". Offer to do that step together.` };
  const season = seasonFor(facts.country, facts.today);
  if (season) return { why: season.why, guide: season.guide };
  const goal = open.find((item) => item.kind === 'goal');
  if (goal) return { why: `They are working towards ${quoted(goal)}. Ask how it goes, or offer one small thing for this week.`, guide: 'savings_goal' };
  const small = facts.isNew ? 'sell' : SMALL[Math.floor(new Date(`${facts.today}T00:00:00Z`).getTime() / DAY_MS) % SMALL.length]!;
  return { why: facts.isNew ? 'They are new here.' : 'Nothing of theirs is waiting today.', guide: small };
}

/** What she is told, in a few lines. */
export function sayOpening({ why, guide }: ReturnType<typeof chooseOpening>, locale: Locale): string {
  const words = guide ? guidesContent(locale).guides[guide] : null;
  return [
    '',
    'How to begin this conversation, if the member only says hello or asks what you can do:',
    `- ${why}`,
    ...(words && guide ? [`- A guide that fits: ${guide} ("${words.title}: ${words.line}"). Somebody could say: "${words.say}"`] : []),
    '- Greet them in a few words and offer this one thing as a question they can answer with yes. Never list what you can do. If they say what they want first, forget this and do that.',
  ].join('\n');
}

/** What works today and how to begin, for one member. Never keeps a conversation from starting. */
export async function roxiStatusFor(database: Database | Executor, userId: string, t: Translator, locale: Locale, now = new Date()): Promise<string> {
  const status = roxiPlatformStatus(t);
  try {
    const joined = async () => (await database.select({ createdAt: users.createdAt }).from(users).where(eq(users.id, userId)).limit(1))[0]?.createdAt;
    const [{ today, timeZone }, place, items, since] = await Promise.all([
      memberClock(database, userId, now),
      memberPlace(database, userId),
      itemsAvailable() ? listItems(database, userId) : [],
      joined(),
    ]);
    const isNew = !!since && now.getTime() - since.getTime() < NEW_DAYS * DAY_MS;
    return `${status}\n${sayOpening(chooseOpening({ items, today, timeZone, country: place?.code.split('.')[1], isNew, locale, now }), locale)}`;
  } catch (error) {
    console.error('roxi.opening', error instanceof Error ? error.message : error);
    return status;
  }
}
