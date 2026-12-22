import type { MessageKey, Translator } from '@/i18n';
import { BOARD_DISTRICTS } from '@/config/boards';
import type { BoardPostView } from '@/server/domains/boards/service';

/** A board post as the app shows it: the same facts as the website's page, with its words already in the member's language. */
export const appPost = (post: BoardPostView, base: string, t: Translator) => ({
  id: post.id,
  district: post.district,
  subdistrict: post.subdistrict,
  subdistrictLabel: t(`board.sub.${post.district}.${post.subdistrict}` as MessageKey),
  kind: post.kind,
  title: post.title,
  body: post.body,
  price: post.priceText,
  town: post.placeName,
  open: post.status === 'open' && !post.expired,
  author: post.author,
  own: post.isAuthor,
  photos: post.photoIds.map((id) => `${base}/media/${id}`),
  at: post.createdAt.toISOString(),
  url: `${base}/${BOARD_DISTRICTS[post.district].slug}/${post.id}`,
});
