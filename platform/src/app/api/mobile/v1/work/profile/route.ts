import { db } from '@/server/db/client';
import { errors } from '@/server/errors';
import { getProfile, saveProfile, activeMember, profileInputSchema } from '@/server/domains/work/service';
import { WORK_FIELDS } from '@/config/work';
import { WORK_RULES } from '@/config/business-rules';
import { placeById } from '@/server/domains/geography/places';
import { forMember } from '../../member';

export const dynamic = 'force-dynamic';

export const GET = forMember(async ({ userId, locale, t }) => {
  await activeMember(db(),userId);
  const profile = await getProfile(db(),userId);
  return {
    fields: WORK_FIELDS.map(value => ({ value, label:t(`work.field.${value}`) })),
    maxFields: WORK_RULES.maxFieldsPerProfile,
    profile: profile && {
      headline:profile.headline, skills:profile.skills || '', about:profile.about, experienceYears:profile.experienceYears,
      portfolioLinks:profile.portfolioLinks, fields:profile.fields, whatsapp:profile.whatsappE164,
      town:await placeById(db(),profile.locationId,locale), openToWork:profile.openToWork,
    },
  };
});

export const POST = forMember(async ({ userId, body }) => {
  const parsed = profileInputSchema.safeParse(body);
  if (!parsed.success) {
    const key = parsed.error.issues[0]?.message;
    throw errors.validation(key?.startsWith('work.error.') ? key : 'error.validation_failed');
  }
  await db().transaction(tx => saveProfile(tx, { userId, input:parsed.data }));
});
