'use client';

import { useState } from 'react';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { costOf, type Grain, type Portion } from '@/server/domains/together/parts';
import { Sack } from './sack';
import { fill, saysPortion, type PortionWords } from './words';

export type TakeWords = PortionWords & { sack: string; howMany: string; part: string; parts: string; pick: string; pickOf: string };
type Buy = { parts: number; /** By everybody but whoever looks. */ taken: number; now: number; totalMinor: number; currency: string; portion: Portion | null; grain: Grain };

/** How many parts: the sack fills up with gold while they choose, and says what they take home and what they pay. It is a plain form without JavaScript. */
export function Take({ buy, words, locale, children }: { buy: Buy; words: TakeWords; locale: string; children: React.ReactNode }) {
  const left = buy.parts - buy.taken;
  const [some, setSome] = useState(Math.min(Math.max(buy.now, 1), left));
  const many = some === 1 ? words.part : fill(words.parts, { n: some });
  const amount = formatLocalPrice(costOf(buy.totalMinor, buy.parts, some), buy.currency, locale);
  return (
    <>
      <Sack parts={buy.parts} taken={buy.taken} picked={some} grain={buy.grain} label={fill(words.sack, { parts: buy.parts, taken: buy.taken })} />
      <div className="jt-take">
        {left > 1 ? <label><span>{words.howMany}</span><input type="range" name="parts" min={1} max={left} value={some} aria-valuetext={many} onChange={(event) => setSome(Number(event.target.value))} /></label> : <input type="hidden" name="parts" value={1} />}
        <output>{buy.portion ? fill(words.pickOf, { parts: many, what: saysPortion(words, buy.portion, some), amount }) : fill(words.pick, { parts: many, amount })}</output>
      </div>
      <div className="jt-send">{children}</div>
    </>
  );
}
