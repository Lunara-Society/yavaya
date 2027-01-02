'use client';

import { useEffect } from 'react';
import './ciudad.css';
import './portada.css';
import { afterwards, keptQuiet, sparing } from './quiet';

/** The styles, on every page of the city: see styles.tsx. And once the page is whole, the doors of light of the links that go into a place (doors.ts). */
export function CityCss() {
  useEffect(() => {
    if (keptQuiet() || sparing()) return;
    let [over, end] = [false, () => {}];
    void afterwards().then(() => import('./doors')).then(({ doors }) => { if (!over) end = doors(keptQuiet); }).catch(() => { /* Without it, they go in as they always did. */ });
    return () => { over = true; end(); };
  }, []);
  return null;
}
