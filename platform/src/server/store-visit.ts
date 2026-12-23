import 'server-only';
import { headers } from 'next/headers';
import { STORE_HEADER } from '@/config/app-store';
import { DomainError } from '@/server/errors';

/** Whether this visit comes from Google Play's app (config/app-store.ts). */
export const fromStoreApp = async (): Promise<boolean> => (await headers()).get(STORE_HEADER) === '1';

/** Before anything digital is sold for money. The pages are closed already; this closes the till. */
export async function refuseSaleInStoreApp(): Promise<void> {
  if (await fromStoreApp()) throw new DomainError('forbidden', 'store_visit.closed');
}
