'use client';

import { useEffect } from 'react';

/** Shuts private things on the screen when their minutes end, or when the browser brings back an old copy of the page. */
export function PrivateClock({ until }: { until: number }) {
  useEffect(() => {
    const shut = () => {
      window.history.replaceState(null, '', '/roxi/memory#privado');
      window.location.reload();
    };
    const check = () => {
      if (Date.now() >= until) shut();
    };
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) shut();
    };
    // A second late, so that the server agrees it is over. A phone asleep keeps no time: it is checked again on waking.
    const timer = window.setTimeout(shut, Math.max(until - Date.now(), 0) + 1_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', restored);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', restored);
    };
  }, [until]);
  return null;
}
