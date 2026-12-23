import { db } from '@/server/db/client';
import { connection } from '@/server/domains/film-studio/service';
import { asFounder } from '../shared';

export const dynamic = 'force-dynamic';

/** Asks the provider whether a film could be made right now, and for how much a second. Costs nothing. */
export const GET = (request: Request) => asFounder(request, (who) => connection(db(), who));
