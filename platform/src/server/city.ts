import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { LOOK_HEADER } from '@/config/look-preview';
import { db } from '@/server/db/client';
import { lookEnabled } from '@/server/domains/platform/looks';

/**
 * Whether this visit has the city by night (docs/LOOK.md): the owner's switch in Admin → Diseño del sitio, or the link that
 * shows it while that is off. It stands on "la plaza", so without the plaza there is none.
 */
export const cityOn = cache(async (): Promise<boolean> => (await lookEnabled(db(), 'plaza')) && ((await lookEnabled(db(), 'ciudad')) || (await headers()).has(LOOK_HEADER)));
