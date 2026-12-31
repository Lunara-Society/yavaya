'use client';

import dynamic from 'next/dynamic';

/**
 * The colour worlds of the site before "la plaza" (docs/LOOK.md): about 9 KB, compressed, that only a visit to the older look
 * asks for (src/app/layout.tsx). The same way of asking as in old-home-styles.tsx.
 */
export const OldWorldsStyles = dynamic(() => import('./old-worlds-css').then((module) => module.OldWorldsCss));
