import 'server-only';
import { and, desc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { boardPosts, miradorVideos, userProfiles } from '@/server/db/schema';
import { GUIDE_SECONDS, guideFiles, type GuideKey } from '@/config/guide';
import { BOARD_DISTRICT_KEYS } from '@/config/boards';
import type { MessageKey, Translator } from '@/i18n';
import { whatsappLink } from '@/server/domains/mercadito/rules';
import { videosByIds, type FeedVideo } from './feed';

/**
 * The home page's screen (docs/mirador/README.md, "The home screen"): what it
 * plays, and the one button under each video.
 *
 * For a district, its explainer film first, then members' videos about that
 * district; for no district, members' videos first and the explainer films
 * after them. Members' videos are Mirador's own: published, not removed, not
 * from a registered demo account or a creator either side blocked, nearest
 * to the viewer first, then newest. While few members have posted, the films
 * carry the screen; nothing is ever made up to fill it.
 *
 * The button follows what the video is about, and only ever does what the
 * thing's own page does:
 *
 * - a Mirador offer of food for sale → "Pedir"; a call for help → "Quiero
 *   ayudar"; anything else offered → "Lo quiero". The page is the video's,
 *   where "Lo quiero" asks the creator for a quantity.
 * - a YavayaGo store → "Pedir", its order form; a provider in Servicios →
 *   "Pedir servicio", their page; a Mercadito listing → "Lo quiero", the
 *   listing; a board post → "Me interesa" or, for a request, "Quiero ayudar".
 *
 * Where the thing's page offers WhatsApp (offers and listings), the button
 * also carries a WhatsApp link with the message written. As on those pages:
 * only for a signed-in member, never on their own video, and only a number
 * the creator chose to share. Yavaya sends nothing; the member presses send.
 */

/** How many members' videos one screen holds: a few minutes of watching, one light query. */
export const SCREEN_VIDEOS = 12;

/** The explainer film of each district that has one (the guide's films, src/config/guide.ts). */
const DISTRICT_FILMS: Record<string, GuideKey> = {
  mercadito: 'mercadito',
  services: 'servicios',
  work: 'trabajo',
  yavayago: 'yavayago',
  community: 'comunidad',
  // Espacio Violeta lives inside Comunidad; its film is public (the guide, YouTube), the space itself is not.
  violeta: 'violeta',
  sanctuary: 'santuario',
  animals: 'animales',
};

/** Films whose title is not "district.<key>.name": Trabajo is "works" in the dictionary, Violeta has its own name. */
const FILM_TITLES: Record<string, string> = { work: 'district.works.name', violeta: 'violeta.name' };

/** Every district a screen can be for. Trabajo is "work" in feeds and "works" in the site's registry; both are accepted. */
export const SCREEN_DISTRICTS: readonly string[] = [...Object.keys(DISTRICT_FILMS), 'works', ...BOARD_DISTRICT_KEYS];

export function screenDistrict(value: string | null): string | null {
  if (!value) return null;
  if (!SCREEN_DISTRICTS.includes(value)) return null;
  return value === 'works' ? 'work' : value;
}

export type ScreenFilm = {
  kind: 'film';
  district: string;
  title: string;
  seconds: number;
  media: ReturnType<typeof guideFiles>;
};

export type ActionKind = 'order' | 'service' | 'want' | 'help' | 'interest';

export type ScreenAction = {
  kind: ActionKind;
  label: string;
  /** The real page of what the video is about, where its own actions are. */
  page: string;
  /** WhatsApp with the message written, when the page itself would offer WhatsApp to this viewer. */
  whatsapp: string | null;
  /** Signing in would let this viewer write on WhatsApp from here. */
  signIn: boolean;
};

export type ScreenVideo = {
  kind: 'video';
  id: string;
  /** The video's own page in Mirador. */
  page: string;
  creator: { name: string; yayId: string | null };
  caption: string;
  place: string | null;
  district: string | null;
  /** Made with Roxi rather than filmed: always labelled as such. */
  ai: boolean;
  durationMs: number;
  width: number;
  height: number;
  media: FeedVideo['media'];
  captions: string | null;
  action: ScreenAction | null;
};

export type ScreenItem = ScreenFilm | ScreenVideo;

type Viewer = { userId: string | null; placeCode: string | null; language: string };

/** What a board post asks for, which sets its button. */
type Extra = { sellerWhatsapp: string | null; postKind: string | null };

/** Which written message each button sends on WhatsApp: asking to order, offering help, or asking about it. */
const SAY: Record<ActionKind, 'order' | 'help' | 'want'> = { order: 'order', help: 'help', want: 'want', service: 'want', interest: 'want' };

/** An offer on the video: food for sale is ordered, a call for help is answered, anything else is asked for. */
function offerKind(offer: NonNullable<FeedVideo['offer']>): ActionKind {
  if (offer.kind === 'need') return 'help';
  const sells = offer.kind === 'sale' || offer.kind === 'contribution';
  if (sells && offer.food) return 'order';
  return 'want';
}

type LinkContext = { video: FeedVideo; link: NonNullable<FeedVideo['link']>; extra: Extra; viewerId: string | null; label: (kind: ActionKind) => string; written: (kind: ActionKind, title: string) => string };

/** The button for each kind of link, opening that thing's own page. */
const LINK_BUTTONS: Record<NonNullable<FeedVideo['link']>['type'], (context: LinkContext) => ScreenAction> = {
  go_store: ({ link, label }) => ({ kind: 'order', label: label('order'), page: link.url, whatsapp: null, signIn: false }),
  service_provider: ({ link, label }) => ({ kind: 'service', label: label('service'), page: link.url, whatsapp: null, signIn: false }),
  mercadito_listing: ({ video, link, extra, viewerId, label, written }) => {
    // Mercadito's own contact rule: members only, not on your own listing, only a number the seller left.
    const number = viewerId && !video.own ? extra.sellerWhatsapp : null;
    return { kind: 'want', label: label('want'), page: link.url, whatsapp: number ? whatsappLink(number, written('want', link.title)) : null, signIn: viewerId === null };
  },
  board_post: ({ link, extra, label }) => {
    const kind: ActionKind = extra.postKind === 'request' ? 'help' : 'interest';
    return { kind, label: label(kind), page: link.url, whatsapp: null, signIn: false };
  },
};

/** The button under one video, for this viewer. Pure: everything it needs is passed in. */
export function screenAction(video: FeedVideo, extra: Extra, viewerId: string | null, t: Translator): ScreenAction | null {
  const written = (kind: ActionKind, title: string) => t(`mirador.screen.say.${SAY[kind]}` as MessageKey, { name: video.creator.name, title });
  const label = (kind: ActionKind) => t(`mirador.screen.action.${kind}` as MessageKey);
  const offer = video.offer?.open ? video.offer : null;

  if (offer) {
    const kind = offerKind(offer);
    return {
      kind,
      label: label(kind),
      page: `/mirador/v/${video.id}`,
      // offerViews already gives the number only to a signed-in member who is not the creator.
      whatsapp: offer.whatsapp ? whatsappLink(offer.whatsapp, written(kind, offer.title)) : null,
      signIn: viewerId === null,
    };
  }

  const link = video.link;
  if (!link) return null;
  return LINK_BUTTONS[link.type]({ video, link, extra, viewerId, label, written });
}

function films(district: string | null, t: Translator): ScreenFilm[] {
  const keys = district ? Object.entries(DISTRICT_FILMS).filter(([key]) => key === district) : Object.entries(DISTRICT_FILMS);
  return keys.map(([key, film]) => ({
    kind: 'film',
    district: key,
    title: t((FILM_TITLES[key] ?? `district.${key}.name`) as MessageKey),
    seconds: GUIDE_SECONDS[film],
    media: guideFiles(film),
  }));
}

/** Inside the viewer's place: its own code or any place under it. */
function within(code: string): SQL {
  return sql`${miradorVideos.locationId} in (select l.id from locations l where l.code = ${code} or ${code} = any(l.path))`;
}

async function videoIds(executor: Executor, district: string | null, viewer: Viewer): Promise<string[]> {
  const conditions: SQL[] = [
    eq(miradorVideos.status, 'ready'),
    sql`${miradorVideos.publishedAt} is not null`,
    isNull(miradorVideos.removedAt),
    // Real videos only: neither a registered demo video nor one by a registered demo account.
    sql`not exists (select 1 from demo_content d where d.removed_at is null and (d.subject_id = ${miradorVideos.id}::text or (d.subject_type = 'user' and d.subject_id = ${miradorVideos.creatorUserId}::text)))`,
  ];
  if (district) conditions.push(eq(miradorVideos.district, district));
  if (viewer.userId) {
    conditions.push(
      sql`not exists (select 1 from mirador_blocks b where (b.blocker_user_id = ${viewer.userId} and b.blocked_user_id = ${miradorVideos.creatorUserId}) or (b.blocker_user_id = ${miradorVideos.creatorUserId} and b.blocked_user_id = ${viewer.userId}))`,
    );
  }
  // Nearest first only when there is a place: Postgres refuses to sort on a constant.
  const order: SQL[] = viewer.placeCode ? [sql`(${miradorVideos.locationId} is not null and ${within(viewer.placeCode)}) desc`] : [];
  const rows = await executor
    .select({ id: miradorVideos.id })
    .from(miradorVideos)
    .where(and(...conditions))
    .orderBy(...order, desc(miradorVideos.publishedAt))
    .limit(SCREEN_VIDEOS);
  return rows.map((row) => row.id);
}

export async function screenReel(executor: Executor, params: { district: string | null; viewer: Viewer; t: Translator }): Promise<ScreenItem[]> {
  const { viewer, t } = params;
  const district = screenDistrict(params.district);
  const ids = await videoIds(executor, district, viewer);
  const videos = await videosByIds(executor, { ids, viewerId: viewer.userId, locale: viewer.language });

  const sellers = viewer.userId ? [...new Set(videos.filter((video) => video.link?.type === 'mercadito_listing').map((video) => video.creator.id))] : [];
  const postIds = videos.flatMap((video) => (video.link?.type === 'board_post' ? [video.link.id] : []));
  const [numbers, posts] = await Promise.all([
    sellers.length ? executor.select({ id: userProfiles.userId, whatsapp: userProfiles.whatsappE164 }).from(userProfiles).where(inArray(userProfiles.userId, sellers)) : [],
    postIds.length ? executor.select({ id: boardPosts.id, kind: boardPosts.kind }).from(boardPosts).where(inArray(boardPosts.id, postIds)) : [],
  ]);
  const numberOf = new Map(numbers.map((row) => [row.id, row.whatsapp]));
  const kindOf = new Map(posts.map((row) => [row.id, row.kind]));

  const items: ScreenVideo[] = videos.map((video) => ({
    kind: 'video',
    id: video.id,
    page: `/mirador/v/${video.id}`,
    creator: { name: video.creator.name, yayId: video.creator.yayId },
    caption: video.caption,
    place: video.place,
    district: video.district,
    ai: video.source === 'ai',
    durationMs: video.durationMs,
    width: video.width,
    height: video.height,
    media: video.media,
    captions: video.captions,
    action: screenAction(
      video,
      { sellerWhatsapp: numberOf.get(video.creator.id) ?? null, postKind: video.link?.type === 'board_post' ? (kindOf.get(video.link.id) ?? null) : null },
      viewer.userId,
      t,
    ),
  }));
  return district ? [...films(district, t), ...items] : [...items, ...films(null, t)];
}
