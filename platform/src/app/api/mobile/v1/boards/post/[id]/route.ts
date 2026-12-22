import { db } from '@/server/db/client';
import { errors } from '@/server/errors';
import { closeBoardPost, getBoardPost } from '@/server/domains/boards/service';
import { whatsappLink } from '@/server/domains/mercadito/rules';
import { siteUrl } from '@/server/seo';
import { forAnyone, forMember } from '../../../member';
import { appPost } from '../../view';

export const dynamic = 'force-dynamic';

/** A post id: a UUID. Matches "0f8fad5b-d9cb-469f-a165-70867728950e"; rejects "x". Try it: https://regex101.com/?regex=%5E%5B0-9a-f-%5D%7B36%7D%24&flags=i */
const ID = /^[0-9a-f-]{36}$/i;

/** One post. The author's WhatsApp is offered to signed-in members only, as on the website. */
export const GET = forAnyone(async ({ params, userId, locale, t }) => {
  const id = params.id ?? '';
  const post = ID.test(id) ? await getBoardPost(db(), { postId: id, viewerId: userId, locale }) : null;
  if (!post) throw errors.notFound('board_post');
  const shown = appPost(post, siteUrl(), t);
  const whatsapp = post.contact?.whatsapp;
  return { post: shown, contact: whatsapp ? whatsappLink(whatsapp, `Yavaya · ${post.title}\n${shown.url}`) : null, signIn: !userId };
});

/** The author closes their own post. */
export const DELETE = forMember(async ({ params, userId }) => {
  const id = params.id ?? '';
  if (!ID.test(id)) throw errors.notFound('board_post');
  await db().transaction((tx) => closeBoardPost(tx, { postId: id, authorUserId: userId }));
});
