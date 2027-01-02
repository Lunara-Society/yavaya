'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import './ciudad.css';
import './portada.css';
import { firstClick, inMenu } from './listening';
import { afterwards, keptQuiet, sparing } from './quiet';

/**
 * The styles, on every page of the city: see styles.tsx. And what every page of it has: the doors of light of the links that go into
 * a place, once the page is whole (doors.ts); the first click, with which the city begins to be heard; and the button in the menu
 * that turns that off (listening.ts).
 */
export function CityCss() {
  const path = usePathname();
  useEffect(firstClick, []);
  useEffect(inMenu, [path]);
  useEffect(() => {
    if (keptQuiet() || sparing()) return;
    let [over, end] = [false, () => {}];
    void afterwards().then(() => import('./doors')).then(({ doors }) => { if (!over) end = doors(keptQuiet); }).catch(() => { /* Without it, they go in as they always did. */ });
    return () => { over = true; end(); };
  }, []);
  return null;
}
