'use server';

import { currentSession } from '@/server/auth/context';
import { db } from '@/server/db/client';
import { sayWell } from '@/server/domains/near/service';
import { isDomainError } from '@/server/errors';

/** "Estoy bien", from the simple screen. How many people were told; null when it could not be done, and then the screen says so instead of calming anybody. */
export async function wellAction(): Promise<number | null> {
  const session = await currentSession();
  if (!session) return null;
  try { return (await db().transaction((tx) => sayWell(tx, session.user.userId))).told; } catch (error) { if (isDomainError(error)) return null; throw error; }
}
