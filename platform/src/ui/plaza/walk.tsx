'use client';

import { useEffect, useRef, useState } from 'react';

/** How long a door takes to open once it is touched, before the camera goes in (plaza.css has the same). */
const STEP = 0.8;

/**
 * Two buttons to walk the street without a finger, for whoever has a mouse or a keyboard; and the step inside: the house that
 * is touched comes closer while its page arrives. The links work without any of it.
 */
export function Walk({ back, next }: { back: string; next: string }) {
  const here = useRef<HTMLDivElement>(null);
  const [end, setEnd] = useState<'start' | 'end' | null>('start');
  const row = () => here.current?.previousElementSibling as HTMLElement | null;
  useEffect(() => {
    const street = row();
    if (!street) return;
    const look = () => setEnd(street.scrollLeft < 8 ? 'start' : street.scrollLeft + street.clientWidth > street.scrollWidth - 8 ? 'end' : null);
    const enter = (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
      (event.target as Element).closest('.pz-house')?.classList.add('is-entered');
    };
    // Back from a page that the browser had kept: the door that was left open is closed again.
    const again = () => street.querySelector('.is-entered')?.classList.remove('is-entered');
    look();
    street.addEventListener('scroll', look, { passive: true });
    street.addEventListener('click', enter);
    window.addEventListener('pageshow', again);
    return () => { street.removeEventListener('scroll', look); street.removeEventListener('click', enter); window.removeEventListener('pageshow', again); };
  }, []);
  const go = (way: 1 | -1) => row()?.scrollBy({ left: way * STEP * (row()?.clientWidth ?? 0), behavior: 'smooth' });
  return (
    <div className="pz-walk" ref={here}>
      <button type="button" onClick={() => go(-1)} disabled={end === 'start'} aria-label={back}><Arrow turned /></button>
      <button type="button" onClick={() => go(1)} disabled={end === 'end'} aria-label={next}><Arrow /></button>
    </div>
  );
}

function Arrow({ turned = false }: { turned?: boolean }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={turned ? { rotate: '180deg' } : undefined}><path d="M5 12h13.5M12.5 6l6 6-6 6" /></svg>;
}
