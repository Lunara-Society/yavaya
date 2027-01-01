'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

/** Closes the menu that holds it when its work is done: on arriving at another page, with Escape, and with a touch outside. The menu opens and closes without any of this. */
export function MenuShut() {
  const here = useRef<HTMLSpanElement>(null);
  const pathname = usePathname();
  useEffect(() => { here.current?.closest('details')?.removeAttribute('open'); }, [pathname]);
  useEffect(() => {
    const menu = here.current?.closest('details');
    if (!menu) return;
    const shut = (event: Event) => {
      if (!menu.open) return;
      if (event instanceof KeyboardEvent) { if (event.key !== 'Escape') return; menu.querySelector('summary')?.focus(); }
      // A link to a place on this same page is an arrival too, and the page does not change.
      else if (menu.contains(event.target as Node) && !(event.target as Element).closest('a[href*="#"]')) return;
      menu.open = false;
    };
    document.addEventListener('keydown', shut);
    document.addEventListener('click', shut);
    return () => { document.removeEventListener('keydown', shut); document.removeEventListener('click', shut); };
  }, []);
  return <span ref={here} hidden />;
}
