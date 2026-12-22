/**
 * "No vas solo" (docs/COMPANY.md): someone who has to go to a hospital or an
 * appointment alone, often an older person, asks for a person to be with
 * them, and someone nearby offers to go.
 *
 * The owner's idea of 21 December 2026: company, emotional support, and help
 * talking with the staff and with everyday care. Companions are neighbours,
 * never medical staff: nothing here is a health service, and the app says so
 * where it matters.
 *
 * Everything public is a key from this file. The person's own words (where
 * exactly, what they need, their name) are sealed and shown only to the one
 * companion they chose, so a list of requests never tells anybody's health.
 */

/** What the company is for. */
export const COMPANY_KINDS = ['appointment', 'surgery', 'hospital_stay', 'going_home', 'errand', 'talk', 'home_visit'] as const;
export type CompanyKind = (typeof COMPANY_KINDS)[number];

/** What helps, in the person's choice. */
export const COMPANY_NEEDS = ['company', 'talk_to_doctor', 'walking', 'paperwork', 'reading', 'night', 'meals', 'translate', 'transport'] as const;
export type CompanyNeed = (typeof COMPANY_NEEDS)[number];

/** What a companion says they can do. Their own word: Yavaya has not checked it, and the app says so. */
export const COMPANION_SKILLS = ['listening', 'first_aid', 'nursing', 'sign_language', 'english', 'miskito', 'own_vehicle', 'nights'] as const;
export type CompanionSkill = (typeof COMPANION_SKILLS)[number];

export const COMPANION_PAY = ['free', 'paid', 'either'] as const;
export type CompanionPay = (typeof COMPANION_PAY)[number];

/** Who a person feels at ease with. A companion says which they are, or says nothing. */
export const COMPANION_GENDERS = ['woman', 'man'] as const;
export type CompanionGender = (typeof COMPANION_GENDERS)[number];
export const COMPANY_PREFERENCES = ['any', ...COMPANION_GENDERS] as const;
export type CompanyPreference = (typeof COMPANY_PREFERENCES)[number];

/** open → matched → here → done, or cancelled by either side. A request nobody took ends by itself. */
export const COMPANY_STATUSES = ['open', 'matched', 'here', 'done', 'cancelled'] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];

/**
 * What a companion can tell the family while they are together. Fixed
 * phrases, on purpose: they travel to people outside Yavaya through the
 * family's link, and none of them says anything about anybody's health.
 */
export const COMPANY_UPDATES = ['waiting', 'inside', 'resting', 'eating', 'leaving', 'fine'] as const;
export type CompanyUpdate = (typeof COMPANY_UPDATES)[number];

/** What each side promises before taking part. All of them, every time. */
export const REQUEST_PLEDGES = ['adult', 'not_medical', 'public_first'] as const;
export const COMPANION_PLEDGES = ['adult', 'not_medical', 'respect', 'no_money_asked'] as const;

/** Kinds that happen behind a private door, and so ask for more than a new companion has. */
export const PRIVATE_KINDS: readonly CompanyKind[] = ['home_visit'];

export const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === 'string' && (list as readonly string[]).includes(value);
