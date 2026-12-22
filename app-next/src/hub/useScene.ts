import { useCallback, useEffect, useRef, useState } from 'react';
import type { Gl, Scene3D } from '../engine/kit';

/**
 * A 3D scene and the numbers it shows: `tell` is called when the scene is born and every time what it
 * depends on changes, so a screen only says what is true now.
 */
export function useScene<T extends Scene3D>(create: (gl: Gl, width: number, height: number) => T, tell: (scene: T) => void, facts: readonly unknown[]) {
  const scene = useRef<T | null>(null);
  // Counted, not just noted: a window that changes size gets a new scene, and it has to be told everything again.
  const [born, setBorn] = useState(0);
  const [stir, setStir] = useState(0);
  const make = useCallback((gl: Gl, width: number, height: number) => { const made = create(gl, width, height); setBorn((n) => n + 1); return made; }, [create]);
  const say = useRef(tell);
  say.current = tell;
  useEffect(() => {
    if (scene.current) say.current(scene.current);
    setStir((n) => n + 1);
    // The facts are the caller's list of what the scene depends on.
  }, [born, ...facts]);
  return { scene, make, stir };
}
