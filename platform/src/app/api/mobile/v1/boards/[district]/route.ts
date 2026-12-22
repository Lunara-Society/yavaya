import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import type { MessageKey } from '@/i18n';
import { db } from '@/server/db/client';
import { locations } from '@/server/db/schema';
import { BOARD_RULES, MEDIA_RULES } from '@/config/business-rules';
import { BOARD_DISTRICTS, BOARD_KINDS, isBoardDistrict, type BoardDistrict } from '@/config/boards';
import { DomainError, errors } from '@/server/errors';
import { requestContext, userAgentHash } from '@/server/auth/context';
import { RATE_LIMITS, consumeRateLimit } from '@/server/security/rate-limit';
import { discardStored, storeImages, type StoredImage } from '@/server/domains/media/service';
import { BOARD_PHOTO_PURPOSE, boardInputSchema, createBoardPost, listBoardPosts, myBoardPosts } from '@/server/domains/boards/service';
import { siteUrl } from '@/server/seo';
import { forAnyone, forMember, textOf } from '../../member';
import { appPost } from '../view';

export const dynamic = 'force-dynamic';

const districtOf = (value: string | undefined): BoardDistrict => {
  if (!value || !isBoardDistrict(value)) throw errors.notFound('board_district');
  return value;
};

/** A district's open posts, with its corners by name. `?mine=1` is the member's own, whatever their state. */
export const GET = forAnyone(async ({ request, params, userId, locale, t }) => {
  const district = districtOf(params.district);
  const query = new URL(request.url).searchParams;
  const corners = BOARD_DISTRICTS[district].subdistricts.map((key) => ({ key, label: t(`board.sub.${district}.${key}` as MessageKey) }));
  if (query.get('mine') && userId) {
    const own = await myBoardPosts(db(), { district, userId, locale });
    return { corners, items: own.map((post) => appPost(post, siteUrl(), t)), hasMore: false, page: 1 };
  }
  const result = await listBoardPosts(db(), {
    district,
    subdistrict: query.get('sub') ?? undefined,
    kind: BOARD_KINDS.find((kind) => kind === query.get('kind')),
    query: query.get('q') ?? undefined,
    placeCode: query.get('place') ?? undefined,
    viewerId: userId,
    page: Number.parseInt(query.get('page') ?? '1', 10) || 1,
    locale,
  });
  return { corners, items: result.items.map((post) => appPost(post, siteUrl(), t)), hasMore: result.hasMore, page: result.page };
});

/** Publishes a post, photos included: the website's own rules and order (api/boards/posts), answered as JSON. */
export const POST = forMember(async ({ request, params, userId }) => {
  const district = districtOf(params.district);
  const limit = await consumeRateLimit(db(), RATE_LIMITS.publishStandard, `board:${userId}`);
  if (!limit.allowed) throw new DomainError('rate_limited', 'board.error.rate_limited');
  const form = await request.formData().catch(() => null);
  if (!form) throw errors.validation('board.error.upload');
  const field = (name: string) => textOf(form.get(name));
  const [place] = await db().select({ id: locations.id }).from(locations).where(eq(locations.code, field('placeCode'))).limit(1);
  const parsed = boardInputSchema.safeParse({
    district,
    subdistrict: field('subdistrict'),
    kind: field('kind'),
    title: field('title'),
    body: field('body'),
    priceText: field('priceText'),
    locationId: place?.id ?? '',
  });
  if (!parsed.success) throw errors.validation(parsed.error.issues[0]?.message ?? 'error.validation_failed');
  const files = form.getAll('photos').filter((entry): entry is File => entry instanceof File && entry.size > 0);
  if (files.length > BOARD_RULES.maxPhotos) throw errors.validation('board.error.photo_count');
  if (files.some((file) => file.size > MEDIA_RULES.maxUploadBytes)) throw errors.validation('media.error.too_large');

  const context = await requestContext();
  const audit = { ipHash: context.addressHash, userAgentHash: await userAgentHash() };
  const bytes = await Promise.all(files.map(async (file) => Buffer.from(await file.arrayBuffer())));
  const stored: StoredImage[] = bytes.length ? await storeImages({ ownerUserId: userId, purpose: BOARD_PHOTO_PURPOSE, files: bytes }) : [];
  try {
    const id = await db().transaction((tx) => createBoardPost(tx, { authorUserId: userId, input: parsed.data, images: stored, audit }));
    revalidatePath(`/${BOARD_DISTRICTS[district].slug}`);
    return { id };
  } catch (error) {
    await discardStored(stored).catch(() => undefined);
    throw error;
  }
});
