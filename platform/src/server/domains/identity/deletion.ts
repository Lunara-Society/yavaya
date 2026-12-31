import 'server-only';
import { and, eq, isNotNull, isNull, ne, or, sql } from 'drizzle-orm';
import { getTableName, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { Executor } from '@/server/db/client';
import {
  aidOrganisations,
  animalsApplications,
  animalsCertificates,
  animalsListings,
  animalsLostFound,
  animalsRescuers,
  barrioSignals,
  boardAlerts,
  boardPosts,
  cleanupTasks,
  communityPosts,
  communityReplies,
  communitySupports,
  companyCompanions,
  companyOffers,
  companyRequests,
  companyThanks,
  connectGrants,
  connectKeys,
  externalIdentities,
  filmAssets,
  filmJobs,
  filmKeys,
  filmPlans,
  goDrivers,
  goOrders,
  goStores,
  goTrips,
  identityPresets,
  media,
  mercaditoListings,
  mercaditoSavedSearches,
  tradeQuotes,
  tradeEvents,
  wantedRequests,
  miradorBlocks,
  miradorComments,
  miradorFollows,
  miradorLikes,
  miradorOfferRequests,
  miradorOffers,
  miradorPreferences,
  miradorSaves,
  miradorVideos,
  miradorViews,
  miradorVoiceJobs,
  notificationPreferences,
  notifications,
  passwordResets,
  playAchievements,
  playItems,
  playProfiles,
  playProgress,
  playRewards,
  playRuns,
  roxiBusinessEntries,
  roxiConnections,
  roxiConversations,
  roxiDrafts,
  roxiFiadoPeople,
  pushSubscriptions,
  roxiItems,
  roxiLists,
  roxiMemorySettings,
  roxiSubscriptions,
  studioPasses,
  roxiTrustedContacts,
  roxiWelcomePlays,
  safeSpaceMembers,
  sanctuaryCandles,
  sanctuaryChurches,
  sanctuaryDevotionals,
  sanctuaryFollows,
  servicesProviderProfiles,
  servicesRequests,
  servicesResponses,
  sessions,
  sunriseInvites,
  sunrises,
  sunriseWatchers,
  twoStepFactors,
  twoStepRecoveryCodes,
  userBlocks,
  userDevices,
  userProfiles,
  userRoles,
  users,
  vaultOwned,
  verificationChallenges,
  whatsappContacts,
  workApplications,
  workInterviews,
  workSearches,
  workSavedPosts,
  workEmployers,
  workPosts,
  workProfiles,
  roxiMind,
  todayEars,
  todayNotices,
} from '@/server/db/schema';
import { errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { closeSunrisesOf } from '@/server/domains/sunrise/close';
import { closeNearOf } from '@/server/domains/near/close';
import { closePlansOf } from '@/server/domains/plans/clock';
import { closeTurnsOf } from '@/server/domains/turns/clock';
import { closeTogetherOf } from '@/server/domains/together/service';
import { generateToken, hashPassword } from '@/server/security/crypto';

/**
 * A member deletes their own account (Google Play requires this in the app and on the web).
 *
 * What goes, and what stays, is the owner's decision of 20 Dec 2026 (CONFIGURATION.md,
 * "Account deletion"):
 * - Gone at once: the name, email, phone and password; what they told each district about
 *   themselves (work, adoptions, rescue, services, deliveries, Espacio Violeta); every session, so all devices are signed
 *   out; their listings, posts, requests and videos, taken out of every feed; their photos and
 *   video files, deleted from storage; their private notes and Roxi's data (fiado book, trusted
 *   contacts, drafts, conversations, connections), profile and notifications.
 * - Kept, attached to nothing but a YAY number: the token ledger and payments (financial records),
 *   reputation, reports, moderation and audit records (fraud and safety). The YAY number is never
 *   reused, so a deleted account cannot be impersonated by a new one.
 *
 * The row stays (status `deactivated`): the kept records point at it, and the token and audit
 * tables refuse deletions by design.
 */

type Owned = { table: PgTable; owner: PgColumn };

/** The member's private, personal-only rows. Removing them affects no one else. */
const PERSONAL: Owned[] = [
  { table: sessions, owner: sessions.userId },
  { table: userDevices, owner: userDevices.userId },
  { table: userProfiles, owner: userProfiles.userId },
  { table: identityPresets, owner: identityPresets.userId },
  { table: externalIdentities, owner: externalIdentities.userId },
  { table: twoStepFactors, owner: twoStepFactors.userId },
  { table: passwordResets, owner: passwordResets.userId },
  { table: verificationChallenges, owner: verificationChallenges.userId },
  { table: notifications, owner: notifications.userId },
  { table: notificationPreferences, owner: notificationPreferences.userId },
  { table: mercaditoSavedSearches, owner: mercaditoSavedSearches.userId },
  // Private quotes go with either party. Remove them before dropping their parent request.
  { table: tradeQuotes, owner: tradeQuotes.sellerId },
  { table: tradeQuotes, owner: tradeQuotes.buyerId },
  { table: wantedRequests, owner: wantedRequests.buyerId },
  { table: tradeEvents, owner: tradeEvents.sellerId },
  { table: boardAlerts, owner: boardAlerts.userId },
  { table: roxiConversations, owner: roxiConversations.userId },
  { table: roxiConnections, owner: roxiConnections.userId },
  { table: roxiItems, owner: roxiItems.userId },
  { table: roxiLists, owner: roxiLists.userId },
  { table: pushSubscriptions, owner: pushSubscriptions.userId },
  { table: roxiMemorySettings, owner: roxiMemorySettings.userId },
  { table: roxiFiadoPeople, owner: roxiFiadoPeople.userId },
  { table: roxiTrustedContacts, owner: roxiTrustedContacts.userId },
  { table: companyThanks, owner: companyThanks.fromUserId },
  { table: companyOffers, owner: companyOffers.companionUserId },
  { table: companyRequests, owner: companyRequests.requesterUserId },
  { table: companyCompanions, owner: companyCompanions.userId },
  { table: sunriseInvites, owner: sunriseInvites.fromUserId },
  { table: sunriseWatchers, owner: sunriseWatchers.watcherUserId },
  { table: sunrises, owner: sunrises.userId },
  { table: todayEars, owner: todayEars.userId },
  { table: roxiMind, owner: roxiMind.ownerUserId },
  { table: userBlocks, owner: userBlocks.blockerUserId },
  { table: roxiDrafts, owner: roxiDrafts.userId },
  { table: whatsappContacts, owner: whatsappContacts.userId },
  { table: twoStepRecoveryCodes, owner: twoStepRecoveryCodes.userId },
  // What they told the districts about themselves: the work profile and what they wrote to employers, their answers to
  // adopt, their papers as a rescuer, provider, employer, driver or organisation (with their WhatsApp).
  { table: workSearches, owner: workSearches.userId },
  { table: workSavedPosts, owner: workSavedPosts.userId },
  { table: workApplications, owner: workApplications.candidateUserId },
  { table: workProfiles, owner: workProfiles.userId },
  { table: workEmployers, owner: workEmployers.userId },
  { table: animalsApplications, owner: animalsApplications.applicantUserId },
  { table: animalsCertificates, owner: animalsCertificates.userId },
  { table: animalsRescuers, owner: animalsRescuers.userId },
  { table: aidOrganisations, owner: aidOrganisations.userId },
  { table: servicesResponses, owner: servicesResponses.providerUserId },
  { table: servicesProviderProfiles, owner: servicesProviderProfiles.userId },
  { table: goDrivers, owner: goDrivers.userId },
  { table: barrioSignals, owner: barrioSignals.userId },
  { table: communitySupports, owner: communitySupports.userId },
  { table: sanctuaryCandles, owner: sanctuaryCandles.userId },
  { table: sanctuaryFollows, owner: sanctuaryFollows.userId },
  // Espacio Violeta: their name there and, with it, every message they wrote.
  { table: safeSpaceMembers, owner: safeSpaceMembers.userId },
  { table: roxiBusinessEntries, owner: roxiBusinessEntries.userId },
  { table: roxiWelcomePlays, owner: roxiWelcomePlays.userId },
  { table: miradorLikes, owner: miradorLikes.userId },
  { table: miradorSaves, owner: miradorSaves.userId },
  { table: miradorViews, owner: miradorViews.userId },
  { table: miradorPreferences, owner: miradorPreferences.userId },
  { table: miradorFollows, owner: miradorFollows.followerUserId },
  { table: miradorFollows, owner: miradorFollows.creatorUserId },
  { table: miradorBlocks, owner: miradorBlocks.blockerUserId },
  { table: miradorOfferRequests, owner: miradorOfferRequests.requesterUserId },
  { table: miradorOffers, owner: miradorOffers.creatorUserId },
  { table: miradorVoiceJobs, owner: miradorVoiceJobs.userId },
  { table: playProfiles, owner: playProfiles.userId },
  { table: playProgress, owner: playProgress.userId },
  { table: playItems, owner: playItems.userId },
  { table: playRuns, owner: playRuns.userId },
  { table: playRewards, owner: playRewards.userId },
  { table: playAchievements, owner: playAchievements.userId },
  { table: vaultOwned, owner: vaultOwned.userId },
  // Their own programs and assistants stop at once: what those hold goes with these.
  { table: connectKeys, owner: connectKeys.userId },
  { table: connectGrants, owner: connectGrants.userId },
  { table: filmKeys, owner: filmKeys.ownerUserId },
  { table: filmJobs, owner: filmJobs.ownerUserId },
  { table: filmAssets, owner: filmAssets.ownerUserId },
];

/**
 * What stays on purpose, attached to nothing but the YAY number. A test asks the database for every column that points at a member:
 * one that is neither removed above nor named here, with its reason, fails (tests/integration/account-deletion.test.ts).
 */
export const KEPT: Readonly<Record<string, string>> = {
  'token_accounts.user_id': 'money', 'token_ledger.actor_user_id': 'money', 'payment_transactions.user_id': 'money', 'reward_grants.user_id': 'money', 'starter_grants.user_id': 'money', 'referrals.inviter_user_id': 'money', 'referrals.invitee_user_id': 'money',
  'roxi_credit_accounts.user_id': 'money', 'roxi_credit_ledger.user_id': 'money', 'roxi_subscriptions.user_id': 'money: the plan is stopped (cleanup)',
  'film_credit_accounts.user_id': 'money', 'film_credit_ledger.user_id': 'money', 'film_plans.user_id': 'money: the plan is stopped (cleanup)', 'studio_passes.user_id': 'money: the pass is stopped (cleanup)',
  'reputation_events.user_id': 'reputation', 'reputation_scores.user_id': 'reputation', 'mercadito_deals.seller_user_id': 'the other side of a deal', 'mercadito_deals.buyer_user_id': 'the other side of a deal',
  'services_reviews.provider_user_id': 'a review belongs to who wrote it', 'services_reviews.reviewer_user_id': 'a review stays, without a name', 'company_thanks.to_user_id': 'who gave the thanks',
  'account_signals.user_id': 'fraud', 'duplicate_candidates.user_id': 'fraud', 'duplicate_candidates.matched_user_id': 'fraud', 'risk_assessments.user_id': 'fraud', 'enforcement_records.user_id': 'safety', 'sanction_appeals.user_id': 'safety', 'reports.reporter_user_id': 'safety', 'safe_space_reports.reported_user_id': 'safety',
  'audit_events.actor_user_id': 'audit', 'user_roles.user_id': 'audit: every role is withdrawn', 'yay_id_registry.user_id': 'the number is never used again',
  'user_blocks.blocked_user_id': 'who blocked them', 'mirador_blocks.blocked_user_id': 'who blocked them', 'sunrise_watchers.owner_user_id': 'closed with their sun', 'company_requests.companion_user_id': 'opened again for who waits',
  'go_orders.customer_user_id': 'the order, without address or phone', 'go_orders.driver_user_id': 'the order', 'go_trips.customer_user_id': 'the trip, without places or phone', 'go_trips.driver_user_id': 'the trip', 'go_trip_offers.driver_user_id': 'the trip', 'go_stores.owner_user_id': 'suspended, without phone or address: orders point at it',
  'animals_listings.adopted_by': 'the animal', 'sunrises.spoke_user_id': "somebody else's sun", 'tickets.assigned_to': 'staff', 'whatsapp_messages.sent_by': 'staff', 'moderation_actions.actor_user_id': 'staff',
  'near_links.user_id': 'erased, once their people were told (closeNearOf)', 'near_journeys.user_id': 'erased (closeNearOf)', 'near_people.owner_user_id': 'erased (closeNearOf)', 'near_people.person_user_id': 'erased (closeNearOf)',
  'turn_bookings.customer_user_id': 'erased, once the shop was told (closeTurnsOf)', 'turn_agendas.owner_user_id': 'erased, once whoever had a turn was told (closeTurnsOf); taken down instead if somebody reported it, and erased once it has been looked at (turnsUpkeep)',
  'business_clients.owner_user_id': 'let go, without the name or telephone of anybody; the receipts of what was paid stay (closePlansOf)', 'business_clients.brought_by_user_id': 'staff', 'business_work.by_user_id': 'staff', 'business_payments.received_by_user_id': 'staff',
  'shared_buy_people.user_id': 'erased, once whoever began it was told (closeTogetherOf)', 'shared_buys.owner_user_id': 'erased, once whoever had joined was told (closeTogetherOf); taken down instead if somebody reported it, and erased once it has been looked at (togetherUpkeep)',
  'today_notices.author_user_id': 'erased, unless somebody reported it: then it is taken down, and erased once it has been looked at (todayUpkeep)',
  'media.owner_user_id': 'an empty row: the file is deleted', 'mirador_videos.creator_user_id': 'removed', 'mercadito_listings.seller_user_id': 'removed', 'board_posts.author_user_id': 'removed', 'community_posts.author_user_id': 'removed', 'community_replies.author_user_id': 'removed', 'services_requests.requester_user_id': 'removed', 'work_posts.employer_user_id': 'removed', 'animals_listings.rescuer_user_id': 'removed', 'animals_lost_found.author_user_id': 'removed', 'sanctuary_devotionals.author_user_id': 'removed', 'mirador_comments.author_user_id': 'removed', 'sanctuary_churches.owner_user_id': 'suspended: other people follow the church',
};
export const PERSONAL_COLUMNS = PERSONAL.map(({ table, owner }) => `${getTableName(table)}.${owner.name}`);

/** A telephone that nobody has, where the table insists on one. */
const NO_PHONE = '+10000000';
const GONE = '—';
/**
 * The words of what was public. They go too, unless somebody reported it: then they stay for who has to look at the report. A scammer
 * must not be able to wipe the proof by leaving.
 */
const WORDS: Array<{ table: PgTable; owner: PgColumn; id: PgColumn; set: SQL }> = [
  { table: mercaditoListings, owner: mercaditoListings.sellerUserId, id: mercaditoListings.id, set: sql`title = ${GONE}, description = ${GONE}, behalf_name = null, behalf_phone_sealed = null` },
  { table: boardPosts, owner: boardPosts.authorUserId, id: boardPosts.id, set: sql`title = ${GONE}, body = ${GONE}, price_text = null` },
  { table: communityPosts, owner: communityPosts.authorUserId, id: communityPosts.id, set: sql`title = ${GONE}, body = ${GONE}` },
  { table: communityReplies, owner: communityReplies.authorUserId, id: communityReplies.id, set: sql`body = ${GONE}` },
  { table: servicesRequests, owner: servicesRequests.requesterUserId, id: servicesRequests.id, set: sql`title = ${GONE}, body = ${GONE}` },
  { table: workPosts, owner: workPosts.employerUserId, id: workPosts.id, set: sql`title = ${GONE}, description = ${GONE}, requirements = null, company_name = null, whatsapp_e164 = ${NO_PHONE}` },
  { table: animalsListings, owner: animalsListings.rescuerUserId, id: animalsListings.id, set: sql`description = ${GONE}, health_notes = null, temperament = null` },
  { table: animalsLostFound, owner: animalsLostFound.authorUserId, id: animalsLostFound.id, set: sql`description = ${GONE}, name = null, whatsapp_e164 = ${NO_PHONE}` },
  { table: sanctuaryDevotionals, owner: sanctuaryDevotionals.authorUserId, id: sanctuaryDevotionals.id, set: sql`title = ${GONE}, body = ${GONE}` },
  { table: miradorComments, owner: miradorComments.authorUserId, id: miradorComments.id, set: sql`body = ${GONE}` },
  { table: miradorVideos, owner: miradorVideos.creatorUserId, id: miradorVideos.id, set: sql`caption = ''` },
];

async function removeWords(tx: Executor, userId: string): Promise<void> {
  for (const { table, owner, id, set } of WORDS) await tx.execute(sql`update ${table} set ${set} where ${owner} = ${userId} and not exists (select 1 from reports r where r.subject_id = ${id}::text)`);
}

const REMOVED = 'removed';

/** "Hoy cerca de ti": a scammer does not wipe the proof by leaving. */
async function removeToday(tx: Executor, userId: string): Promise<void> {
  await tx.execute(sql`delete from ${todayNotices} where ${todayNotices.authorUserId} = ${userId} and not exists (select 1 from reports r where r.subject_id = ${todayNotices.id}::text)`);
  await tx.update(todayNotices).set({ state: REMOVED }).where(eq(todayNotices.authorUserId, userId));
}

/** Public content: taken out of every feed (status `removed`), kept only as a moderation record. */
async function removePublicContent(tx: Executor, userId: string, now: Date): Promise<string[]> {
  const removedBy = { status: REMOVED, removedBy: userId } as const;
  await tx.update(mercaditoListings).set({ ...removedBy, updatedAt: now }).where(and(eq(mercaditoListings.sellerUserId, userId), ne(mercaditoListings.status, REMOVED)));
  await tx.update(boardPosts).set({ ...removedBy, closedAt: now, updatedAt: now }).where(and(eq(boardPosts.authorUserId, userId), ne(boardPosts.status, REMOVED)));
  await tx.update(communityPosts).set({ ...removedBy, updatedAt: now }).where(and(eq(communityPosts.authorUserId, userId), ne(communityPosts.status, REMOVED)));
  await tx.update(communityReplies).set(removedBy).where(and(eq(communityReplies.authorUserId, userId), ne(communityReplies.status, REMOVED)));
  await tx.update(servicesRequests).set({ ...removedBy, updatedAt: now }).where(and(eq(servicesRequests.requesterUserId, userId), ne(servicesRequests.status, REMOVED)));
  await tx.execute(sql`delete from ${workInterviews} where application_id in (select a.id from work_applications a join work_posts p on a.post_id = p.id where p.employer_user_id = ${userId})`);
  await tx.update(workPosts).set({ ...removedBy, updatedAt: now }).where(and(eq(workPosts.employerUserId, userId), ne(workPosts.status, REMOVED)));
  await tx.update(animalsListings).set({ ...removedBy, updatedAt: now }).where(and(eq(animalsListings.rescuerUserId, userId), ne(animalsListings.status, REMOVED)));
  await tx.update(animalsLostFound).set({ ...removedBy, updatedAt: now }).where(and(eq(animalsLostFound.authorUserId, userId), ne(animalsLostFound.status, REMOVED)));
  await tx.update(sanctuaryDevotionals).set(removedBy).where(and(eq(sanctuaryDevotionals.authorUserId, userId), ne(sanctuaryDevotionals.status, REMOVED)));
  // Someone waiting for this member's company is not left waiting: the request opens again.
  await tx.update(companyRequests).set({ status: 'open', companionUserId: null, matchedAt: null }).where(and(eq(companyRequests.companionUserId, userId), eq(companyRequests.status, 'matched')));
  // Whoever could see their sun is told that they no longer can: silence must not pass for good news.
  await closeSunrisesOf(tx, userId);
  await closeNearOf(tx, userId);
  await removeToday(tx, userId);
  await closeTurnsOf(tx, userId);
  await closeTogetherOf(tx, userId);
  await closePlansOf(tx, userId);
  await tx.update(miradorComments).set({ status: REMOVED }).where(eq(miradorComments.authorUserId, userId));
  // A store that closed for good takes no orders; those that it had point at it. A church belongs to more people than who wrote it here.
  await tx.update(goStores).set({ status: 'suspended', about: GONE, address: GONE, whatsappE164: NO_PHONE, updatedAt: now }).where(eq(goStores.ownerUserId, userId));
  await tx.update(sanctuaryChurches).set({ status: 'suspended', whatsappE164: null, updatedAt: now }).where(eq(sanctuaryChurches.ownerUserId, userId));
  // Where they live and their phone. An order or trip that is under way still needs them: the upkeep erases those a day after it ends.
  const ended = { orders: and(eq(goOrders.customerUserId, userId), isNotNull(goOrders.closedAt)), trips: and(eq(goTrips.customerUserId, userId), isNotNull(goTrips.closedAt)) };
  await tx.update(goOrders).set({ dropoffLatitude: null, dropoffLongitude: null, dropoffDirections: null, customerWhatsappE164: null, recipientName: null, note: null }).where(ended.orders);
  await tx.update(goTrips).set({ pickupLatitude: null, pickupLongitude: null, pickupDirections: null, dropoffLatitude: null, dropoffLongitude: null, dropoffDirections: null, customerWhatsappE164: null }).where(ended.trips);
  await tx.update(userRoles).set({ revokedAt: now }).where(and(eq(userRoles.userId, userId), isNull(userRoles.revokedAt)));
  await removeWords(tx, userId);

  const videos = await tx
    .update(miradorVideos)
    .set({ status: REMOVED, removedAt: now, removedBy: userId, removedReason: 'account_deleted', updatedAt: now })
    .where(and(eq(miradorVideos.creatorUserId, userId), ne(miradorVideos.status, REMOVED)))
    .returning({ original: miradorVideos.originalKey, playback: miradorVideos.playbackKey, low: miradorVideos.lowKey, poster: miradorVideos.posterKey });
  const photos = await tx
    .update(media)
    .set({ status: REMOVED, removedAt: now, sourceSha256: '' })
    // Each trade image is unique to a single proposal, even if it was uploaded by the other party.
    .where(and(eq(media.status, 'active'), or(
      eq(media.ownerUserId, userId),
      and(eq(media.purpose, 'trade_quote'), sql`${media.id} in (
        select jsonb_array_elements_text(${tradeQuotes.photos})::uuid from ${tradeQuotes} where ${tradeQuotes.buyerId} = ${userId}
      )`),
    )))
    .returning({ key: media.storageKey });
  const films = await tx.select({ key: filmJobs.storageKey }).from(filmJobs).where(eq(filmJobs.ownerUserId, userId));
  const references = await tx.select({ key: filmAssets.storageKey }).from(filmAssets).where(eq(filmAssets.ownerUserId, userId));
  return [...[...films, ...references].map(({ key }) => key), ...videos.flatMap((video) => [video.original, video.playback, video.low, video.poster]), ...photos.map((photo) => photo.key)].filter((key): key is string => Boolean(key));
}

/**
 * Deletes the member's account. What lives outside this database (their files, a plan that would go
 * on charging) is written down in the same transaction, and `runCleanup` does it once that has
 * committed: a rollback never loses a file, and one that cannot be deleted now is tried again.
 */
export async function deleteOwnAccount(tx: Executor, params: { userId: string; now?: Date }): Promise<string[]> {
  const now = params.now ?? new Date();
  const [user] = await tx.select({ id: users.id, yayId: users.yayId, deactivatedAt: users.deactivatedAt }).from(users).where(eq(users.id, params.userId)).for('update');
  if (!user || user.deactivatedAt) throw errors.notFound('user');

  const storageKeys = await removePublicContent(tx, user.id, now);
  // One after another on the transaction's single connection, in the listed order.
  await PERSONAL.reduce(async (previous, { table, owner }) => {
    await previous;
    await tx.delete(table).where(eq(owner, user.id));
  }, Promise.resolve());

  const [plan] = await tx.select({ id: roxiSubscriptions.providerSubscriptionId, replaced: roxiSubscriptions.replacedSubscriptionId }).from(roxiSubscriptions).where(eq(roxiSubscriptions.userId, user.id));
  const [studio] = await tx.select({ id: filmPlans.providerSubscriptionId }).from(filmPlans).where(and(eq(filmPlans.userId, user.id), ne(filmPlans.status, 'ended')));
  const [pass] = await tx.select({ id: studioPasses.providerSubscriptionId }).from(studioPasses).where(and(eq(studioPasses.userId, user.id), ne(studioPasses.status, 'ended')));
  const plans = [plan?.id, plan?.replaced, studio?.id, pass?.id].filter((id): id is string => Boolean(id));
  const outside = [...storageKeys.map((ref) => ({ kind: 'file' as const, ref })), ...plans.map((ref) => ({ kind: 'subscription' as const, ref }))];
  if (outside.length) await tx.insert(cleanupTasks).values(outside);

  // The address stays unique and unusable, so the email can open a new account later.
  const tombstone = `deleted-${user.id}@deleted.invalid`;
  await tx
    .update(users)
    .set({
      email: tombstone,
      emailNormalized: tombstone,
      emailVerifiedAt: null,
      phoneE164: null,
      phoneVerifiedAt: null,
      passwordHash: await hashPassword(generateToken()),
      passwordUpdatedAt: now,
      displayName: `YAY-${user.yayId}`,
      previousDisplayName: null,
      status: 'deactivated',
      deactivatedAt: now,
      lastSeenAt: null,
      updatedAt: now,
    })
    .where(eq(users.id, user.id));

  await recordAudit(tx, {
    actorType: 'user',
    actorUserId: user.id,
    action: 'identity.account_deleted',
    subjectType: 'user',
    subjectId: user.id,
    metadata: { files: storageKeys.length },
  });
  return storageKeys;
}

