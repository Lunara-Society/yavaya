/**
 * The permission catalogue.
 *
 * Permissions are checked by key on the server. Nothing is authorised by
 * hiding a button, by a value the browser sent, or by comparing an email
 * address in application code.
 */
export const PERMISSIONS = {
  // Identity ----------------------------------------------------------------
  'users.read': 'identity',
  'users.suspend': 'identity',
  'users.ban': 'identity',
  'users.restore': 'identity',
  'users.merge_review': 'identity',
  'users.verify_identity': 'identity',

  // Reputation --------------------------------------------------------------
  'reputation.read': 'reputation',
  'reputation.adjust': 'reputation',
  'reputation.configure': 'reputation',

  // Tokens ------------------------------------------------------------------
  'tokens.read_any': 'tokens',
  'tokens.grant': 'tokens',
  'tokens.revoke': 'tokens',
  'tokens.configure': 'tokens',

  // Moderation --------------------------------------------------------------
  'moderation.queue.read': 'moderation',
  'moderation.ticket.assign': 'moderation',
  'moderation.ticket.resolve': 'moderation',
  'moderation.content.remove': 'moderation',
  'moderation.enforcement.issue': 'moderation',
  'moderation.enforcement.revoke': 'moderation',

  // District operations -----------------------------------------------------
  'drivers.review': 'delivery',
  'drivers.approve': 'delivery',
  'stores.review': 'delivery',
  'causes.review': 'community',
  'causes.approve': 'community',
  'adoptions.review': 'animals',
  'adoptions.approve': 'animals',
  'listings.moderate': 'marketplace',
  'sanctuary.review': 'sanctuary',
  'services.review': 'services',
  'work.moderate': 'work',
  'work.review': 'work',
  'safe_space.review': 'community',
  'whatsapp.inbox': 'support',
  /** The businesses with a plan: their telephones, what was done for them and what they paid. */
  'business.plans': 'services',
  /** Turning Roxi's WhatsApp answers on or off for everyone: the owner's call, so admin only. */
  'whatsapp.roxi': 'platform',

  // Platform ----------------------------------------------------------------
  'districts.manage': 'platform',
  'settings.manage': 'platform',
  'flags.manage': 'platform',
  'demo.manage': 'platform',
  'analytics.read': 'platform',
  'audit.read': 'audit',
  // Appointing people to staff roles. Admin only: whoever can appoint can
  // appoint themselves, so this is never part of a narrower role.
  'roles.manage': 'platform',
  'payments.read': 'payments',
  'payments.reconcile': 'payments',
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

export const PERMISSION_KEYS = Object.keys(PERMISSIONS) as PermissionKey[];

/**
 * System roles.
 *
 * `admin` holds everything. The narrower roles exist so day-to-day operations
 * do not require the full-authority account — least privilege is the default,
 * even for staff.
 */
export const SYSTEM_ROLES: Record<
  string,
  { name: string; description: string; permissions: readonly PermissionKey[] }
> = {
  admin: {
    name: 'Administrator',
    description: 'Full administrative authority over the platform.',
    permissions: PERMISSION_KEYS,
  },
  moderator: {
    name: 'Moderator',
    description: 'Handles reports, tickets and content enforcement.',
    permissions: [
      'users.read',
      'users.suspend',
      'reputation.read',
      'moderation.queue.read',
      'moderation.ticket.assign',
      'moderation.ticket.resolve',
      'moderation.content.remove',
      'moderation.enforcement.issue',
      'listings.moderate',
      'sanctuary.review',
      'services.review',
      'work.moderate',
      'work.review',
    ],
  },
  district_reviewer: {
    name: 'District reviewer',
    description: 'Reviews YavayaGo stores and drivers, causes, adoption applications, churches, professional licences and employers.',
    permissions: [
      'users.read',
      'drivers.review',
      'drivers.approve',
      'stores.review',
      'causes.review',
      'causes.approve',
      'adoptions.review',
      'adoptions.approve',
      'sanctuary.review',
      'services.review',
      'work.review',
    ],
  },
  /*
   * The face of the community: welcomes people, looks after the town square
   * and the causes, and handles reports there. Deliberately without
   * suspending or banning accounts — that stays with moderators, so the
   * person members know as their friendly contact is never also the one who
   * shuts them out.
   */
  community_manager: {
    name: 'Community manager',
    description: 'Looks after the community: handles reports, removes harmful posts, reviews causes. Cannot suspend or ban.',
    permissions: [
      'users.read',
      'reputation.read',
      'moderation.queue.read',
      'moderation.ticket.assign',
      'moderation.ticket.resolve',
      'moderation.content.remove',
      'causes.review',
      'causes.approve',
      'listings.moderate',
      'work.moderate',
    ],
  },
  /*
   * Espacio Violeta's reports are read only by guardians the owner chose by
   * name — not by every moderator. A reported message there can be about
   * abuse, and the person who reads it should have been picked for that.
   */
  safe_space_guardian: {
    name: 'Espacio Violeta guardian',
    description: 'Reads and decides reports inside Espacio Violeta. Nothing else.',
    permissions: ['safe_space.review'],
  },
  /** Whoever visits businesses and looks after them (docs/PLANS-BUSINESS.md). Sees nothing else of the team's. */
  business_host: {
    name: 'Business host',
    description: 'Registers businesses, notes what was done for them and what they paid. Nothing else.',
    permissions: ['business.plans'],
  },
  support: {
    name: 'Support',
    description: 'Reads accounts and tickets to help users; changes nothing.',
    permissions: ['users.read', 'reputation.read', 'moderation.queue.read', 'tokens.read_any', 'whatsapp.inbox'],
  },
  member: {
    name: 'Member',
    description: 'A verified Yavaya member. Holds no administrative permission.',
    permissions: [],
  },
};
