'use client';

import { lazy, Suspense, type ComponentType } from 'react';
import type { Locale } from '@/i18n/config';
import type { LetterKind } from '@/server/domains/roxi/letters/kinds';
import type { LetterProps } from './letter';

/**
 * The papers in the reader's language, and only that one downloaded. React's
 * own `lazy`: next/dynamic announces the file without the nonce that our
 * security policy asks for, and the browser refuses it and says so.
 */
const PAPER: Record<Locale, ComponentType<LetterProps>> = { es: lazy(() => import('./es').then((own) => ({ default: own.Paper }))), en: lazy(() => import('./en').then((own) => ({ default: own.Paper }))) };
const SMALL: Record<Locale, ComponentType<{ kind: LetterKind }>> = { es: lazy(() => import('./es').then((own) => ({ default: own.Small }))), en: lazy(() => import('./en').then((own) => ({ default: own.Small }))) };

export function Paper({ locale, ...props }: LetterProps & { locale: Locale }) {
  const Own = PAPER[locale] ?? PAPER.es;
  return <Suspense><Own {...props} /></Suspense>;
}
export function Small({ locale, kind }: { locale: Locale; kind: LetterKind }) {
  const Own = SMALL[locale] ?? SMALL.es;
  return <Suspense fallback={<span className="lt-small" aria-hidden="true" />}><Own kind={kind} /></Suspense>;
}
