import 'server-only';
import { cache } from 'react';
import { db } from '@/server/db/client';
import { lookEnabled } from '@/server/domains/platform/looks';

/** Whether the site is "la plaza" (docs/LOOK.md): the owner's switch in Admin → Diseño del sitio, read once for each request. */
export const plazaOn = cache((): Promise<boolean> => lookEnabled(db(), 'plaza'));
