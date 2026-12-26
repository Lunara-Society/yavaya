import { currentSession } from '@/server/auth/context';
import { db } from '@/server/db/client';
import { isFounder } from '@/server/domains/film-studio/access';
import { abilities, lessons } from '@/server/domains/roxi/school/store';

export const dynamic = 'force-dynamic';

/** Everything that was handed in, in a file: for the founder to give to whoever looks at it with him. */
export async function GET(): Promise<Response> {
  const session = await currentSession();
  if (!(await isFounder(db(), session ? { userId: session.user.userId, status: session.user.status } : null))) return new Response(null, { status: 404 });
  const [all, can] = await Promise.all([lessons(db()), abilities(db())]);
  const body = { lessons: all.map(({ state, look, uses, lesson }) => ({ state, look, uses, ...lesson })), abilities: can.map(({ id: _id, ...one }) => one) };
  return new Response(JSON.stringify(body, null, 1), { headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': 'attachment; filename="lecciones-de-roxi.json"', 'cache-control': 'no-store' } });
}
