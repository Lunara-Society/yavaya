import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { LOOK_HEADER } from '@/config/look-preview';
import { db } from '@/server/db/client';
import { lookEnabled } from '@/server/domains/platform/looks';

/**
 * Whether this visit has the city by night (docs/LOOK.md): the owner's switch in Admin → Diseño del sitio, or the link that
 * shows it before it is on. It is the night of "la plaza", so without the plaza there is none.
 */
export const cityOn = cache(async (): Promise<boolean> => (await lookEnabled(db(), 'plaza')) && ((await lookEnabled(db(), 'ciudad')) || (await headers()).has(LOOK_HEADER)));
/** They have just opened the link: whatever colours they had chosen before, they came to see this. */
export const cityArrives = async (): Promise<boolean> => (await headers()).get(LOOK_HEADER) === 'arrives';
