import 'server-only';
import { eq } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { locations } from '@/server/db/schema';

/** A place by its code, whatever its size: a filter may be of a whole country, although a notice may not. */
export async function placeByCode(executor: Executor, code: string): Promise<{ id: string; code: string; name: string } | null> {
  const [row] = await executor.select({ id: locations.id, code: locations.code, name: locations.name }).from(locations).where(eq(locations.code, code.slice(0, 120))).limit(1);
  return row ?? null;
}
