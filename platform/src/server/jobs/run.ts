import { checkSearches } from '@/server/domains/work/desk';
import { remindMeetings } from '@/server/domains/work/interviews';
import 'dotenv/config';
import { closeDb, db } from '@/server/db/client';
import { graduateMonitoredAccounts } from '@/server/domains/identity/service';
import { expireDueDemoContent } from '@/server/domains/platform/demo';
import { purgeExpiredSessions } from '@/server/auth/session';
import { purgeExpiredRateLimits } from '@/server/security/rate-limit';
import { verifyAuditChain } from '@/server/domains/audit/service';
import { deliverScheduledWords } from '@/server/domains/sanctuary/service';
import { deliverDailyLight } from '@/server/domains/sanctuary/daily';
import { sunriseUpkeep } from '@/server/domains/sunrise/service';
import { sendDailyDigests } from '@/server/domains/notifications/digest';
import { sendAdoptionFollowUps } from '@/server/domains/animals/service';
import { expireLostFound } from '@/server/domains/animals/lost-found';
import { purgeJobRuns, recordJobRun, sendOpsEmails } from '@/server/domains/ops/alerts';
import { purgeSafeSpace } from '@/server/domains/safe-space/service';
import { purgeOldActivity } from '@/server/domains/notifications/activity';
import { deliverSanctionNotices, liftExpiredSuspensions } from '@/server/domains/access/sanctions';
import { expireWorkPosts } from '@/server/domains/work/service';
import { reconcilePendingPayments } from '@/server/domains/payments/service';
import { grantDueStarterTokens } from '@/server/domains/tokens/service';
import { goUpkeep } from '@/server/domains/go/service';
import { tripsUpkeep } from '@/server/domains/go/trips';
import { purgeSiteStats } from '@/server/domains/stats/service';
import { purgeAppHealth } from '@/server/domains/ops/app-health';
import { runCleanup } from '@/server/domains/ops/cleanup';
import { meterOpenConversations, plansUpkeep } from '@/server/domains/roxi/billing';
import { deliverDueReminders } from '@/server/domains/roxi/items';
import { ringWaiting } from '@/server/domains/alerts/service';
import { eraseConversations } from '@/server/domains/roxi/memory';
import { runWatches, sendDailyOpportunities } from '@/server/domains/roxi/world';
import { expireListingDrafts } from '@/server/domains/roxi/drafts';
import { sweepProcessing } from '@/server/domains/mirador/process';
import { expireUploads } from '@/server/domains/mirador/upload';
import { expireOffers } from '@/server/domains/mirador/offers';
import { sweepVoiceovers } from '@/server/domains/mirador/voice';
import { filmPlansUpkeep } from '@/server/domains/film-studio/billing';
import { passUpkeep } from '@/server/domains/studio-3d/billing';
import { dropOldQuotes, refresh as refreshFilms } from '@/server/domains/film-studio/service';
import { connectUpkeep } from '@/server/domains/connect/oauth';
import { schoolUpkeep } from '@/server/domains/roxi/school/class';
import { discardStored } from '@/server/domains/media/service';
import { shieldUpkeep } from '@/server/domains/roxi/shield';
import { todayUpkeep } from '@/server/domains/today/service';
import { togetherUpkeep } from '@/server/domains/together/service';
import { businessUpkeep } from '@/server/domains/plans/clock';
import { turnsUpkeep } from '@/server/domains/turns/clock';
import { nearUpkeep } from '@/server/domains/near/service';
import { quakesUpkeep } from '@/server/domains/near/quakes';
import { refreshFoodPrices } from '@/server/domains/prices/service';
import { flushJobReporting, reportJobError, reportJobFailure, startJobReporting } from '@/server/observability/jobs';

/**
 * Entry point for Yavaya's scheduled work.
 *
 * The job functions themselves live with the domains that own them. This
 * module exists because they had no caller: every one of them was exported and
 * invoked from nowhere, so the maintenance the deployment guide instructs an
 * operator to schedule could not actually be scheduled.
 *
 * One process per invocation, driven by the host's scheduler. There is no
 * in-process timer anywhere in Yavaya, deliberately — the application must
 * survive being started, stopped and replicated by a platform that owes it no
 * warning, which also makes it safe on shared hosting where idle processes are
 * stopped.
 *
 * Every job is idempotent and safe to re-run, so a missed tick costs nothing
 * and an overlapping one is harmless.
 */

type JobOutcome = {
  /** Written to stdout for the scheduler's log. */
  summary: string;
  /**
   * Non-zero exit. Reserved for a job that has found something an operator
   * must look at — not for "there was nothing to do".
   */
  failed?: boolean;
};

const JOBS: Record<string, () => Promise<JobOutcome>> = {
  /** Ends the 72-hour enhanced monitoring window for accounts in good standing. */
  'graduate-monitored': async () => {
    const graduated = await graduateMonitoredAccounts(db());
    return { summary: `graduated ${graduated} account(s) out of monitoring` };
  },

  /**
   * Retires demo content once it reaches its configured lifetime. Demo content
   * that outlives its window would start looking like real activity, which is
   * the one thing it may never do.
   */
  'expire-demo': async () => {
    const expired = await expireDueDemoContent(db());
    return { summary: `expired ${expired.length} demo item(s)` };
  },

  /** Drops sessions that can no longer authenticate anyone. */
  'purge-sessions': async () => {
    const removed = await purgeExpiredSessions(db());
    return { summary: `purged ${removed} expired session(s)` };
  },

  /** Visit statistics older than SITE_STATS_RULES.keepDays are deleted. */
  'purge-site-stats': async () => {
    const removed = await purgeSiteStats(db());
    return { summary: `deleted ${removed.views} page-count and ${removed.vitals} speed row(s) past their time` };
  },

  /** The app's own counts, its failures and old words about cuts (docs/APP-HEALTH.md). */
  'purge-app-health': async () => {
    return { summary: `deleted ${await purgeAppHealth(db())} old app record(s)` };
  },

  /** A member's own AI (docs/CONNECT.md): passes that ran out, connections that ended and assistants nobody let in. */
  'purge-connect': async () => {
    const gone = await connectUpkeep(db());
    await schoolUpkeep(db());
    return { summary: `dropped ${gone.tokens} pass(es), ${gone.grants} ended connection(s) and ${gone.clients} assistant(s) nobody let in` };
  },

  /** Drops rate-limit counters whose window has closed. */
  'purge-rate-limits': async () => {
    await purgeExpiredRateLimits(db());
    return { summary: 'purged expired rate-limit counters' };
  },

  /**
   * Recomputes the audit hash chain and reports the first inconsistency.
   *
   * This is the only job that can fail meaningfully, and it exits non-zero when
   * it does so the scheduler's failure mail is the alert. A hash chain nobody
   * checks proves nothing — and a check whose result goes nowhere is a chain
   * nobody checks.
   */
  'verify-audit-chain': async () => {
    const result = await verifyAuditChain(db());
    if (result.valid) {
      return { summary: `audit chain intact across ${result.checked} event(s)` };
    }
    return {
      summary:
        `AUDIT CHAIN BROKEN after ${result.checked} event(s): ` +
        `${result.reason} at event ${result.brokenAtId}`,
      failed: true,
    };
  },

  /** Words prepared ahead reach followers on their morning. */
  'deliver-words': async () => {
    const result = await deliverScheduledWords(db());
    return { summary: `announced ${result.delivered} word(s) to ${result.notified} follower(s); ${result.skipped} past their day` };
  },

  /** "Buenos días": whose sun has not come up by the hour they set, and the emails their people asked for. */
  'sunrise-watch': async () => {
    const result = await sunriseUpkeep(db());
    return { summary: `announced ${result.told} missing sun(s), mailed ${result.mailed}, failed ${result.failed}`, failed: result.failed > 0 };
  },

  /** The daily prayer, saying, quote or blessing: members are told at their 8 o'clock. */
  'daily-light': async () => {
    const result = await deliverDailyLight(db());
    return { summary: `announced ${result.notified} daily light(s)` };
  },

  /** A month after an adoption, adopter and rescuer are asked how it is going. */
  'adoption-follow-ups': async () => {
    const result = await sendAdoptionFollowUps(db());
    return { summary: `asked about ${result.sent} adoption(s)` };
  },

  /** Lost-and-found posts close after their time, and their authors are told. */
  'expire-lost-found': async () => {
    const result = await expireLostFound(db());
    return { summary: `closed ${result.closed} lost-and-found post(s)` };
  },

  /** Job and project posts close after their time; employer and candidates are told. */
  'expire-work-posts': async () => {
    const result = await expireWorkPosts(db());
    const reminded = await db().transaction(tx => remindMeetings(tx));
    const searches = await checkSearches(db());
    return { summary: `closed ${result.closed} work post(s), ${reminded} interview reminders, ${searches.sent} search notices` };
  },

  /** Espacio Violeta forgets: old messages, old conversations, decided reports. */
  'purge-safe-space': async () => {
    const result = await purgeSafeSpace(db());
    return { summary: `deleted ${result.room} room and ${result.thread} private message(s), ${result.threads} empty conversation(s), ${result.reports} decided report(s)` };
  },

  /** Timed suspensions end on time, and the member is told (SANCTION_RULES). */
  'lift-suspensions': async () => {
    const notices = await liftExpiredSuspensions(db());
    await deliverSanctionNotices(notices);
    return { summary: `lifted ${notices.length} suspension(s) that had run their time` };
  },

  /** Activity is kept for a week, then deleted (LIVE_FEED_RULES.keepDays). */
  'purge-activity': async () => {
    const removed = await purgeOldActivity(db());
    return { summary: `deleted ${removed} activity event(s) older than a week` };
  },

  /** Payments whose notification never arrived are read from the provider again. */
  'reconcile-payments': async () => {
    const result = await reconcilePendingPayments(db());
    return { summary: `checked ${result.checked} waiting payment(s), settled ${result.settled}, ${result.failed} failed`, failed: result.failed > 0 && result.settled === 0 };
  },

  /** YavayaGo: unanswered orders cancelled, idle drivers offline, old drop-off points erased. */
  'go-upkeep': async () => {
    const result = await goUpkeep(db());
    const trips = await tripsUpkeep(db());
    if (result.expired + result.offline + result.erased + trips.expired + trips.erased === 0) return { summary: 'no YavayaGo upkeep needed' };
    return {
      summary: `cancelled ${result.expired} unanswered order(s), ${result.offline} driver(s) offline, erased ${result.erased} old address(es); closed ${trips.expired} unchosen trip request(s), erased ${trips.erased} old trip point(s)`,
    };
  },

  /** Roxi: each finished conversation's real cost counted as credits; renewals and endings of paid plans read from Stripe. */
  'roxi-upkeep': async () => {
    const meter = await meterOpenConversations(db());
    // After metering: a conversation's cost is read from the same record this deletes.
    const forgotten = await eraseConversations(db());
    const plans = await plansUpkeep(db());
    const reminders = await deliverDueReminders(db());
    // The web server rings within seconds (alerts/clock.ts); this is for the day when it is not there to do it.
    const alerts = await ringWaiting(db());
    const watches = await runWatches(db());
    const daily = await sendDailyOpportunities(db());
    // Listing drafts past their time, photos and all: rows in the transaction, objects once it commits.
    const drafts = await db().transaction((tx) => expireListingDrafts(tx));
    if (drafts.dropped.length) await discardStored(drafts.dropped.map((storageKey) => ({ storageKey })));
    if (meter.metered + meter.unmetered + plans.renewed + plans.ended + plans.replaced + reminders.sent + alerts.rang + watches.sent + daily.sent + drafts.expired + forgotten.erased + forgotten.waiting === 0) return { summary: 'no Roxi upkeep needed' };
    return {
      summary: `metered ${meter.metered} conversation(s) (${meter.waiting} waiting, ${meter.unmetered} never reported); ${plans.renewed} plan(s) renewed, ${plans.ended} ended, ${plans.replaced} replaced subscription(s) cancelled; ${reminders.sent} reminder(s) and capsule(s) sent, ${alerts.rang} alert(s) rung; ${watches.sent} watch match(es) from ${watches.checked} watch(es); ${daily.sent} daily opportunit(ies) for ${daily.members} member(s); ${drafts.expired} listing draft(s) expired; ${forgotten.erased} conversation(s) erased at ElevenLabs, ${forgotten.waiting} still to erase`,
    };
  },

  /** Files and plans of deleted accounts that could not be removed at once (ops/cleanup.ts). */
  'cleanup': async () => {
    const result = await runCleanup(db());
    if (result.done + result.waiting === 0) return { summary: 'no cleanup left' };
    return { summary: `finished ${result.done} deletion(s) outside the database, ${result.waiting} to be tried again, ${result.late} of them late`, failed: result.late > 0 };
  },

  /**
   * Mirador (docs/mirador/README.md): videos whose processing was cut short
   * (a restart, a crash) are processed again, those out of tries are failed
   * with their original deleted, and uploads never finished are cleared.
   */
  'mirador-upkeep': async () => {
    const swept = await sweepProcessing(db());
    const expired = await expireUploads(db());
    const offers = await expireOffers(db());
    const voices = await sweepVoiceovers(db());
    if (swept.processed + swept.failed + expired + offers + voices.done + voices.refunded === 0) return { summary: 'no Mirador upkeep needed' };
    return { summary: `processed ${swept.processed} video(s), failed ${swept.failed}, cleared ${expired} unfinished upload(s), closed ${offers} offer(s) past their time; ${voices.done} narration(s) made, ${voices.refunded} refunded` };
  },

  /** Yavaya Studio: films that were ordered are followed and kept here, also when its page is closed (docs/FILM-STUDIO.md). */
  'film-studio': async () => {
    const seen = await refreshFilms(db());
    const dropped = await dropOldQuotes(db());
    const [films, passes] = [await filmPlansUpkeep(db()), await passUpkeep(db())];
    const plans = { renewed: films.renewed + passes.renewed, ended: films.ended + passes.ended };
    if (seen.looked + dropped + plans.renewed + plans.ended === 0) return { summary: 'no films being made' };
    return { summary: `plans: ${plans.renewed} renewed, ${plans.ended} ended; asked about ${seen.looked} film(s), ${seen.finished} finished; dropped ${dropped} price(s) nobody accepted` };
  },

  /** Days 1 to 6 of the starter tokens, for members verified in the last 7 days. */
  'starter-tokens': async () => {
    const result = await grantDueStarterTokens(db());
    return { summary: `granted ${result.granted} starter token(s) to ${result.members} member(s)` };
  },

  /** The team hears, once a day, what waits for them and what failed. */
  'ops-email': async () => {
    await purgeJobRuns(db());
    const result = await sendOpsEmails(db());
    return { summary: result.skipped ? `no operations email: ${result.skipped}` : `sent ${result.sent} operations email(s)` };
  },

  /** The daily email summary, for members whose morning it is. */
  'send-digests': async () => {
    const result = await sendDailyDigests(db());
    if (result.skipped) return { summary: `no summaries: ${result.skipped}` };
    return { summary: `sent ${result.sent} summary email(s), ${result.failed} failed`, failed: result.failed > 0 && result.sent === 0 };
  },

  /** Marks of suspicious messages that are a month old (docs/roxi/SHIELD.md). */
  'shield-upkeep': async () => ({ summary: `erased ${(await shieldUpkeep(db())).erased}` }),

  /** Businesses with a plan: who has to be asked today, whose plan ended, and what is erased (docs/PLANS-BUSINESS.md). */
  'plans-upkeep': async () => { const { told, ended, erased, registered, moved, warned, charged, troubled, stopped } = await businessUpkeep(db()); return { summary: `told ${told}, ended ${ended}, erased ${erased}; cards: registered ${registered}, moved ${moved}, warned ${warned}, charged ${charged}, troubled ${troubled}, stopped ${stopped}` }; },
  /** Notices of "Hoy cerca de ti" whose day has passed (docs/TODAY.md). */
  'turns-upkeep': async () => { const { told, erased } = await turnsUpkeep(db()); return { summary: `told ${told}, erased ${erased}` }; },
  /** Sacks of "Compremos juntos" whose day came first, and what is left of the others (docs/TOGETHER.md). */
  'together-upkeep': async () => { const { missed, erased } = await togetherUpkeep(db()); return { summary: `missed ${missed}, erased ${erased}` }; },
  'today-upkeep': async () => ({ summary: `erased ${(await todayUpkeep(db())).erased}` }),

  /** Who said at what time they would arrive and did not say that they did (docs/NEAR.md), and who has to be asked after an earthquake. */
  'near-upkeep': async () => {
    const { asked, told } = await nearUpkeep(db());
    const quakes = await quakesUpkeep(db()).catch(() => null);
    return { summary: `asked ${asked + (quakes?.asked ?? 0)}, told ${told}${quakes ? '' : '; the earthquakes could not be read'}` };
  },

  /**
   * What basic things cost, from the offices of each country (docs/roxi/PRICES.md): asked once a day. One that does not
   * answer today is no alarm: what is kept is still true, and it stops being told by itself when it is too old.
   */
  'food-prices': async () => {
    const { read, failed, skipped } = await refreshFoodPrices(db());
    return { summary: skipped ? 'no food prices to ask for yet' : `read ${read} food price(s)${failed.length ? `; ${failed.join('; ')}` : ''}` };
  },

  /**
   * Everything above on one schedule, for hosts that give a deployment a
   * single cron (Railway does). Meant for every 15 minutes. Each job runs
   * even if an earlier one failed; the tick fails if any did. The audit chain
   * is checked once a day, in the first tick after 09:00 UTC.
   */
  tick: async () => {
    const now = new Date();
    const names = ['graduate-monitored', 'expire-demo', 'purge-rate-limits', 'purge-connect', 'purge-sessions', 'sunrise-watch', 'near-upkeep', 'today-upkeep', 'together-upkeep', 'turns-upkeep', 'plans-upkeep', 'shield-upkeep', 'deliver-words', 'daily-light', 'adoption-follow-ups', 'expire-lost-found', 'expire-work-posts', 'purge-safe-space', 'lift-suspensions', 'purge-activity', 'purge-site-stats', 'purge-app-health', 'reconcile-payments', 'starter-tokens', 'go-upkeep', 'roxi-upkeep', 'mirador-upkeep', 'cleanup', 'film-studio', 'send-digests', 'ops-email', 'food-prices'];
    if (now.getUTCHours() === 9 && now.getUTCMinutes() < 15) names.push('verify-audit-chain');
    const lines: string[] = [];
    let failed = false;
    for (const name of names) {
      const startedAt = new Date();
      try {
        const outcome = await JOBS[name]!();
        failed ||= Boolean(outcome.failed);
        if (outcome.failed) reportJobFailure(name, outcome.summary);
        lines.push(`${name}: ${outcome.summary}`);
        // Quiet skips are not worth a row every fifteen minutes; work done and failures are.
        if (outcome.failed || !/^no |: 0 |^(closed|purged|deleted|asked|announced|sent|granted) 0\b/.test(outcome.summary)) await recordJobRun(db(), name, !outcome.failed, outcome.summary, startedAt);
      } catch (error) {
        failed = true;
        reportJobError(name, error);
        const message = error instanceof Error ? error.message : String(error);
        lines.push(`${name}: FAILED ${message}`);
        await recordJobRun(db(), name, false, `FAILED ${message}`, startedAt);
      }
    }
    // A heartbeat: the operations page shows when the scheduler last ran at all.
    await recordJobRun(db(), 'tick', !failed, failed ? lines.filter((l) => l.includes('FAILED')).join(' | ') : `${names.length} job(s) ran`, now);
    return { summary: `\n  ${lines.join('\n  ')}`, failed };
  },
};

export const JOB_NAMES = Object.keys(JOBS) as ReadonlyArray<keyof typeof JOBS & string>;

async function main(): Promise<void> {
  const name = process.argv[2];

  if (!name || !(name in JOBS)) {
    // eslint-disable-next-line no-console
    console.error(
      name
        ? `unknown job: ${name}\n\navailable jobs:\n${JOB_NAMES.map((j) => `  ${j}`).join('\n')}`
        : `usage: node jobs.cjs <job>\n\navailable jobs:\n${JOB_NAMES.map((j) => `  ${j}`).join('\n')}`,
    );
    process.exitCode = 2;
    return;
  }

  await startJobReporting();
  const startedAt = Date.now();
  const outcome = await JOBS[name]!();
  // The tick reports each of its jobs itself; any other job reports its own failure here.
  if (outcome.failed && name !== 'tick') reportJobFailure(name, outcome.summary);
  const elapsed = Date.now() - startedAt;

  const line = `[${new Date().toISOString()}] ${name}: ${outcome.summary} (${elapsed}ms)`;
  if (outcome.failed) {
    // eslint-disable-next-line no-console
    console.error(line);
    process.exitCode = 1;
  } else {
    // eslint-disable-next-line no-console
    console.log(line);
  }
}

main()
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error(`[${new Date().toISOString()}] job failed:`, error);
    reportJobError(process.argv[2] ?? 'unknown', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await flushJobReporting();
    // Without this the pool keeps the process alive and the scheduler's slot
    // never frees.
    await closeDb();
  });
