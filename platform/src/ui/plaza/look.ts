import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { themeAttributeAt } from '@/config/preferences';
import { db } from '@/server/db/client';
import { cityOn } from '@/server/city';
import { lookEnabled } from '@/server/domains/platform/looks';
import { resolveThemeAttribute } from '@/server/preferences';

/** Whether the site is "la plaza" (docs/LOOK.md): the owner's switch in Admin → Diseño del sitio, read once for each request. */
export const plazaOn = cache((): Promise<boolean> => lookEnabled(db(), 'plaza'));

/** Whether this page is seen by night: always in the city; in the street, for whoever chose dark colours, and never in its Santuario. */
export const byNight = cache(async (): Promise<boolean> => themeAttributeAt((await headers()).get('x-pathname'), await resolveThemeAttribute(), await cityOn()) === 'dark');

/** Whether this page is drawn as the city by night (docs/LOOK.md, ui/ciudad): the look is there for this visit, and it is night on this page. */
export const cityHere = cache(async (): Promise<boolean> => (await cityOn()) && (await byNight()));
