import { z } from 'zod';
import { db } from '@/server/db/client';
import { errors } from '@/server/errors';
import { getPost, getProfile } from '@/server/domains/work/service';
import { forMember } from '../../member';

export const dynamic = 'force-dynamic';

export const GET = forMember(async ({ userId, locale, request, t }) => {
  const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get('id'));
  if (!id.success) throw errors.notFound('work_post');
  const data = await getPost(db(), { postId:id.data, viewerId:userId, viewerIsModerator:false, locale });
  if (!data) throw errors.notFound('work_post');
  const profile = await getProfile(db(),userId);
  const { post, myApplication, isEmployer } = data;
  return {
    description:post.description, requirements:post.requirements, owned:isEmployer,
    stage:myApplication?.status, open:post.status === 'open',
    starter:profile?.status === 'active' ? t('work.search.starter', { title:post.title, headline:profile.headline }) : null,
  };
});
