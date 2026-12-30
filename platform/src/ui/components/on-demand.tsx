'use client';

import { lazy, Suspense, type ComponentType } from 'react';

/** For panels opened exclusively by a client event or a session effect. Keep the surrounding screen usable while the chunk arrives. */
export function onDemand<P extends object>(load: () => Promise<ComponentType<P>>) {
  const Panel = lazy(async () => ({ default: await load() }));
  return function DeferredPanel(props: P) {
    return <Suspense fallback={null}><Panel {...props} /></Suspense>;
  };
}
