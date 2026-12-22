import 'server-only';
import { and, eq, ne } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { Executor } from '@/server/db/client';
import {
  animalsListings,
  animalsLostFound,
  boardAlerts,
  boardPosts,
  communityPosts,
  communityReplies,
  externalIdentities,
  goDrivers,
  goStores,
  identityPresets,
  media,
  mercaditoListings,
  mercaditoSavedSearches,
  miradorVideos,
  notificationPreferences,
  notifications,
  passwordResets,
  roxiConnections,
  roxiConversations,
  roxiDrafts,
  roxiFiadoPeople,
  roxiItems,
  roxiTrustedContacts,
  companyCompanions,
  companyOffers,
  companyRequests,
  companyThanks,
  userBlocks,
  sunriseInvites,
  sunriseWatchers,
  sunrises,
  sanctuaryDevotionals,
  servicesProviderProfiles,
  servicesRequests,
  sessions,
  twoStepFactors,
  userDevices,
  userProfiles,
  users,
  verificationChallenges,
  whatsappContacts,
  workPosts,
} from '@/server/db/schema';
import { errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { closeSunrisesOf } from '@/server/domains/sunrise/close';
import { generateToken, hashPassword } from '@/server/security/crypto';

/**
 * A member deletes their own account (Google Play requires this in the app and on the web).
 *
 * What goes, and what stays, is the owner's decision of 20 Dec 2026 (CONFIGURATION.md,
 * "Account deletion"):
 * - Gone at once: the name, email, phone and password; every session, so all devices are signed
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
  { table: boardAlerts, owner: boardAlerts.userId },
  { table: roxiConversations, owner: roxiConversations.userId },
  { table: roxiConnections, owner: roxiConnections.userId },
  { table: roxiItems, owner: roxiItems.userId },
  { table: roxiFiadoPeople, owner: roxiFiadoPeople.userId },
  { table: roxiTrustedContacts, owner: roxiTrustedContacts.userId },
  { table: companyThanks, owner: companyThanks.fromUserId },
  { table: companyOffers, owner: companyOffers.companionUserId },
  { table: companyRequests, owner: companyRequests.requesterUserId },
  { table: companyCompanions, owner: companyCompanions.userId },
  { table: sunriseInvites, owner: sunriseInvites.fromUserId },
  { table: sunriseWatchers, owner: sunriseWatchers.watcherUserId },
  { table: sunrises, owner: sunrises.userId },
  { table: userBlocks, owner: userBlocks.blockerUserId },
  { table: roxiDrafts, owner: roxiDrafts.userId },
  { table: whatsappContacts, owner: whatsappContacts.userId },
];

const REMOVED = 'removed';

/** Public content: taken out of every feed (status `removed`), kept only as a moderation record. */
async function removePublicContent(tx: Executor, userId: string, now: Date): Promise<string[]> {
  const removedBy = { status: REMOVED, removedBy: userId } as const;
  await tx.update(mercaditoListings).set({ ...removedBy, updatedAt: now }).where(and(eq(mercaditoListings.sellerUserId, userId), ne(mercaditoListings.status, REMOVED)));
  await tx.update(boardPosts).set({ ...removedBy, closedAt: now, updatedAt: now }).where(and(eq(boardPosts.authorUserId, userId), ne(boardPosts.status, REMOVED)));
  await tx.update(communityPosts).set({ ...removedBy, updatedAt: now }).where(and(eq(communityPosts.authorUserId, userId), ne(communityPosts.status, REMOVED)));
  await tx.update(communityReplies).set(removedBy).where(and(eq(communityReplies.authorUserId, userId), ne(communityReplies.status, REMOVED)));
  await tx.update(servicesRequests).set({ ...removedBy, updatedAt: now }).where(and(eq(servicesRequests.requesterUserId, userId), ne(servicesRequests.status, REMOVED)));
  await tx.update(workPosts).set({ ...removedBy, updatedAt: now }).where(and(eq(workPosts.employerUserId, userId), ne(workPosts.status, REMOVED)));
  await tx.update(animalsListings).set({ ...removedBy, updatedAt: now }).where(and(eq(animalsListings.rescuerUserId, userId), ne(animalsListings.status, REMOVED)));
  await tx.update(animalsLostFound).set({ ...removedBy, updatedAt: now }).where(and(eq(animalsLostFound.authorUserId, userId), ne(animalsLostFound.status, REMOVED)));
  await tx.update(sanctuaryDevotionals).set(removedBy).where(and(eq(sanctuaryDevotionals.authorUserId, userId), ne(sanctuaryDevotionals.status, REMOVED)));
  // Someone waiting for this member's company is not left waiting: the request opens again.
  await tx.update(companyRequests).set({ status: 'open', companionUserId: null, matchedAt: null }).where(and(eq(companyRequests.companionUserId, userId), eq(companyRequests.status, 'matched')));
  // Whoever could see their sun is told that they no longer can: silence must not pass for good news.
  await closeSunrisesOf(tx, userId);
  // A provider, store or driver who left cannot be booked or sent orders.
  await tx.update(servicesProviderProfiles).set({ status: 'suspended', updatedAt: now }).where(eq(servicesProviderProfiles.userId, userId));
  await tx.update(goStores).set({ status: 'suspended', updatedAt: now }).where(eq(goStores.ownerUserId, userId));
  await tx.update(goDrivers).set({ status: 'suspended', updatedAt: now }).where(eq(goDrivers.userId, userId));

  const videos = await tx
    .update(miradorVideos)
    .set({ status: REMOVED, removedAt: now, removedBy: userId, removedReason: 'account_deleted', updatedAt: now })
    .where(and(eq(miradorVideos.creatorUserId, userId), ne(miradorVideos.status, REMOVED)))
    .returning({ original: miradorVideos.originalKey, playback: miradorVideos.playbackKey, low: miradorVideos.lowKey, poster: miradorVideos.posterKey });
  const photos = await tx
    .update(media)
    .set({ status: REMOVED, removedAt: now })
    .where(and(eq(media.ownerUserId, userId), eq(media.status, 'active')))
    .returning({ key: media.storageKey });
  return [...videos.flatMap((video) => [video.original, video.playback, video.low, video.poster]), ...photos.map((photo) => photo.key)].filter((key): key is string => Boolean(key));
}

/**
 * Deletes the member's account. Returns the storage keys of their photos and videos, which the
 * caller deletes once the transaction has committed (a rollback must never lose the files).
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

