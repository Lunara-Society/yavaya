'use client';

import dynamic from 'next/dynamic';

/**
 * The styles of the two home pages before "la plaza" (docs/LOOK.md). They stay one switch away (Admin → Diseño del sitio), and
 * a page downloads every stylesheet that is imported anywhere under it, used or not: asked for this way, only a visit that is
 * shown one of those pages pays for them.
 */
export const OldHomeStyles = dynamic(() => import('./old-home-css').then((module) => module.OldHomeCss));
