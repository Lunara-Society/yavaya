'use client';

import dynamic from 'next/dynamic';

/**
 * The styles of the city by night (docs/LOOK.md). While its switch is off only whoever opens its link is shown it, and when it
 * is on a visit by day does not need them: asked for this way, nobody else pays for them (the same as in old-worlds-styles.tsx).
 */
export const CityStyles = dynamic(() => import('./styles-css').then((module) => module.CityCss));
