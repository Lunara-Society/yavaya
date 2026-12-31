import { eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { tradeQuotes } from '@/server/db/schema';
import { unseal } from '@/server/auth/sealed';
import { readActiveImage } from '@/server/domains/media/service';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const key = unseal<{ mediaId: string; id: string; revision: number }>(
    'trade-photo',
    new URL(request.url).searchParams.get('key'),
  );
  const absent = () => new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  if (!key) return absent();
  const [q] = await db()
    .select({ photos: tradeQuotes.photos, state: tradeQuotes.state, revision: tradeQuotes.revision })
    .from(tradeQuotes)
    .where(eq(tradeQuotes.id, key.id));
  if (!q || q.revision !== key.revision || !q.photos.includes(key.mediaId) || q.state === 'withdrawn') return absent();
  const photo = await readActiveImage(db(), key.mediaId, { allowPrivate: true });
  if (!photo) return absent();
  return new Response(new Uint8Array(photo.body), {
    headers: { 'Content-Type': photo.contentType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
