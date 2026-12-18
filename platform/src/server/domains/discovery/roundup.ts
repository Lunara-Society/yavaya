import type { Executor } from '@/server/db/client';
import { LIVE_FEED_RULES } from '@/config/business-rules';
import type { MessageKey, Translator } from '@/i18n';
import { districtPulse, type DistrictPulse } from './pulse';
import { recentOpportunities, type Opportunity } from './recent';

/**
 * "Lo nuevo en Yavaya": the week's roundup, written once and posted to the
 * channels the owner chooses (Discord first).
 *
 * It says only what really happened. The counts are the home page's district
 * pulse for the same week, and the highlights are the home page's "recent
 * opportunities" — both already leave out demo content, withdrawn listings
 * and expired posts — narrowed to what appeared inside the week. A quiet week
 * is said to be quiet; nothing is padded to look busy.
 */
export type WeeklyRoundup = {
  from: Date;
  to: Date;
  /** Districts with something new this week, busiest first. */
  districts: { key: string; week: number }[];
  /** The newest public things that appeared this week, newest first. */
  newest: Opportunity[];
  /** Everything new this week, across every district. */
  total: number;
};

/** How many highlights a post carries: enough to be worth reading, few enough to read on a phone. */
export const ROUNDUP_HIGHLIGHTS = 5;

/** More than the post shows, because the newest of each kind may fall outside the week and be dropped. */
const CANDIDATES = 40;

const HOURS_PER_DAY = 24;
const MS_PER_HOUR = 3_600_000;
const DAY_MS = HOURS_PER_DAY * MS_PER_HOUR;

export async function weeklyRoundup(executor: Executor, params: { locale: string; now?: Date }): Promise<WeeklyRoundup> {
  const now = params.now ?? new Date();
  const [pulse, opportunities] = await Promise.all([
    districtPulse(executor, { now }),
    recentOpportunities(executor, { locale: params.locale, limit: CANDIDATES }),
  ]);
  return assembleRoundup(pulse, opportunities, { now, limit: ROUNDUP_HIGHLIGHTS });
}

/** The week the live feed calls "this week", so the roundup and the home page never disagree. */
export function assembleRoundup(
  pulse: Record<string, DistrictPulse>,
  opportunities: Opportunity[],
  options: { now: Date; limit: number },
): WeeklyRoundup {
  const from = new Date(options.now.getTime() - LIVE_FEED_RULES.keepDays * DAY_MS);
  const districts = Object.entries(pulse)
    .filter(([, counts]) => counts.week > 0)
    .map(([key, counts]) => ({ key, week: counts.week }))
    .sort((a, b) => b.week - a.week);
  const newest = opportunities
    .filter((item) => item.at >= from && item.at <= options.now)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, options.limit);
  const total = districts.reduce((sum, district) => sum + district.week, 0);
  return { from, to: options.now, districts, newest, total };
}

/**
 * The work district is "work" in the feed and "works" in the dictionary; every
 * other district's name key follows its feed key.
 */
function districtName(t: Translator, key: string): string {
  return t(`district.${key === 'work' ? 'works' : key}.name` as MessageKey);
}

/** One highlight: its title, what it costs or pays when it says, and where. */
function itemLine(t: Translator, item: Opportunity, money: (minor: number, currency: string) => string): string {
  const detail = item.price ? money(item.price.minor, item.price.currency) : item.payText;
  return detail ? t('roundup.item_priced', { title: item.title, detail, place: item.placeName }) : t('roundup.item', { title: item.title, place: item.placeName });
}

/**
 * The roundup as plain text, for a channel post. Plain on purpose: it reads
 * the same in Discord, WhatsApp and a notes app, and each link opens the real
 * page so the reader checks it there.
 */
export function roundupText(
  roundup: WeeklyRoundup,
  input: { t: Translator; locale: string; baseUrl: string; money: (minor: number, currency: string) => string },
): string {
  const { t, locale, baseUrl } = input;
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' });
  const lines = [t('roundup.title'), t('roundup.period', { from: day.format(roundup.from), to: day.format(roundup.to) }), ''];

  if (roundup.total === 0 && roundup.newest.length === 0) {
    lines.push(t('roundup.quiet'), '', t('roundup.invite', { url: baseUrl }));
    return lines.join('\n');
  }

  if (roundup.districts.length > 0) {
    lines.push(
      t(roundup.total === 1 ? 'roundup.total_one' : 'roundup.total_many', { count: roundup.total }),
      ...roundup.districts.map((district) => t('roundup.district', { name: districtName(t, district.key), count: district.week })),
      '',
    );
  }

  if (roundup.newest.length > 0) {
    lines.push(t('roundup.newest'), ...roundup.newest.flatMap((item) => [itemLine(t, item, input.money), `${baseUrl}${item.href}`]), '');
  }

  lines.push(t('roundup.invite', { url: baseUrl }));
  return lines.join('\n');
}
