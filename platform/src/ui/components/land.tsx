'use client';

import { useEffect } from 'react';

/** After a form, whoever sent it is taken to what came of it: the address that comes back loses its "#", and they would stay looking at the empty form. `turn` changes each time. */
export function Land({ to, turn }: { to: string; turn: number }) {
  useEffect(() => { document.getElementById(to)?.scrollIntoView({ block: 'center' }); }, [to, turn]);
  return null;
}
