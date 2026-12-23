'use client';

import { useEffect } from 'react';
import { useFormStatus } from 'react-dom';
import { lookAction } from './actions';

const EVERY_MS = 6000;

/** Asks how the films are going, only while somebody is looking. */
export function Looking() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let left = false;
    const look = async () => {
      if (!document.hidden) await lookAction().catch(() => undefined);
      if (!left) timer = setTimeout(look, EVERY_MS);
    };
    timer = setTimeout(look, EVERY_MS);
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, []);
  return null;
}

/** A button that cannot be pressed twice, and says what it is doing. */
export function Press({ children, wait, gold }: { children: string; wait?: string; gold?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={gold ? 'btn btn-gold' : 'btn'} disabled={pending}>
      {pending && wait ? wait : children}
    </button>
  );
}
