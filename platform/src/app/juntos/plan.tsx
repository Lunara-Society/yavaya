'use client';

import { useEffect, useRef, useState } from 'react';
import { parsePriceToMinor } from '@/server/domains/mercadito/price-input';
import { costOf, grainOf, portionOf, type Grain } from '@/server/domains/together/parts';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { Sack } from './sack';
import { fill, saysPortion, type PortionWords } from './words';

export type PlanWords = PortionWords & { sack: string; willBe: string; willBeOf: string; look: string; lookOne: string };
type Seen = { parts: number; mine: number; grain: Grain; said: string };

/** While they write what they want to buy, the sack shows how it is shared out and what each one pays. What Roxi prepared comes after the "#" of the address, so it never reached a server. */
export function Plan({ words, currency, locale, partsMin, partsMax }: { words: PlanWords; currency: string; locale: string; partsMin: number; partsMax: number }) {
  const here = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState<Seen | null>(null);
  useEffect(() => {
    const form = here.current?.closest('form');
    if (!form) return;
    const box = (name: string) => { const one = form.elements.namedItem(name); return one instanceof HTMLInputElement ? one : null; };
    const look = () => {
      const [title, parts, mine, total] = [box('title')?.value ?? '', Number(box('parts')?.value), Number(box('mine')?.value), parsePriceToMinor(box('total')?.value ?? '')];
      if (!Number.isInteger(parts) || parts < partsMin || parts > partsMax || !Number.isInteger(mine) || mine < 1 || mine >= parts) return setSeen(null);
      const portion = portionOf(title, parts);
      const amount = total ? formatLocalPrice(costOf(total, parts), currency, locale) : '';
      const said = !total ? '' : portion ? fill(words.willBeOf, { what: saysPortion(words, portion), amount }) : fill(words.willBe, { amount });
      setSeen({ parts, mine, grain: grainOf(title), said });
    };
    const given = new URLSearchParams(window.location.hash.slice(1));
    if (given.has('t')) {
      form.closest('details')?.setAttribute('open', '');
      for (const [name, key] of [['title', 't'], ['total', 'p'], ['parts', 'n']] as const) { const [one, value] = [box(name), given.get(key)]; if (one && value) one.value = value; }
      window.history.replaceState(null, '', window.location.pathname);
      form.scrollIntoView({ block: 'start' });
    }
    look();
    form.addEventListener('input', look);
    return () => form.removeEventListener('input', look);
  }, [words, currency, locale, partsMin, partsMax]);
  return (
    <div className="jt-plan" ref={here} aria-live="polite">
      {seen ? <><Sack parts={seen.parts} taken={0} picked={seen.mine} grain={seen.grain} label={fill(words.sack, { parts: seen.parts, taken: seen.mine })} /><p><strong>{seen.said}</strong> {seen.parts - seen.mine === 1 ? words.lookOne : fill(words.look, { n: seen.parts - seen.mine })}</p></> : null}
    </div>
  );
}
