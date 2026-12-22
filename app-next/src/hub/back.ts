import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * What the phone's own "back" does: the same as the arrow of the page that is on top. Whoever is three pages into a tool goes
 * back one, not out of it. Android only tells the window (HubHost), never the page, so the pages say here who is on top.
 */
type Way = { current: () => void };
const tops: Way[] = [];
const stand = (way: Way) => { tops.push(way); return () => { tops.splice(tops.indexOf(way), 1); }; };

function useWay(onBack: () => void): Way {
  const way = useRef(onBack);
  way.current = onBack;
  return way;
}

/** For a page: on top of everything that was there before it. */
export function useBack(onBack: () => void): void {
  const way = useWay(onBack);
  useEffect(() => stand(way), [way]);
}
/** For what holds pages: under the ones that open at the same time as it does. */
export function useBackUnder(onBack: () => void): void {
  const way = useWay(onBack);
  useLayoutEffect(() => stand(way), [way]);
}
/** False when there was nobody to ask. */
export function goBack(): boolean {
  const top = tops.at(-1);
  top?.current();
  return Boolean(top);
}
