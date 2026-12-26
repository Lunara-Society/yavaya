import type { ReactNode, Ref } from 'react';
import { emptyCorner, names, type View, type XY } from './draw';

/** What is drawn on top of the city. All of it in the same metres. */
export type Drawn = { roads: Array<{ d: string; colour: string }>; walks: string[]; dots: Array<{ at: XY; colour: string }>; marks: Array<{ at: XY; kind: 'from' | 'on' | 'to'; text?: string }> };
const WIDTH = 390;

/** The map of the trip, or of a route (docs/BUS.md). `rest`: where the map is going, so that no name jumps on the way. `children`: the bus. */
export function BusMap({ view, rest = view, streets, water, drawn, label, lake, up, children, svg }: { view: View; rest?: View; streets: string; water: readonly string[]; drawn: Drawn; label: string; lake: string; up: string; children?: (u: number) => ReactNode; svg?: Ref<SVGSVGElement> }) {
  /** What a pixel of a telephone measures at this distance. */
  const u = view.w / WIDTH;
  const named = drawn.marks.filter(({ text }) => text);
  const where = names(rest, WIDTH, named.map(({ at, kind, text }) => ({ at, text: text!, pin: kind === 'to' })));
  return (
    <div className="bus-map">
      <svg ref={svg} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} role="img" aria-label={label}>
        {water.map((d, i) => <path key={i} className="is-water" d={`${d}z`} />)}
        <path className="is-street" d={streets} />
        {drawn.walks.map((d, i) => <path key={i} className="is-walk" d={d} />)}
        {drawn.roads.map(({ d }, i) => <path key={i} className="is-edge" d={d} />)}
        {drawn.roads.map(({ d, colour }, i) => <path key={i} className="is-road" d={d} stroke={colour} pathLength={1} />)}
        {drawn.dots.map(({ at: [x, y], colour }, i) => <circle key={i} className="is-stop" cx={x} cy={y} r={2.6 * u} stroke={colour} />)}
        {children?.(u)}
        {drawn.marks.map((mark, i) => { const { at: [x, y], kind, text } = mark; const name = where[named.indexOf(mark)]; return (
          <g key={i} className={`is-mark is-${kind}`} transform={`translate(${x} ${y}) scale(${u})`}>
            {kind === 'to' ? <path d="M0 0C-3-7-10-11-10-19a10 10 0 0 1 20 0C10-11 3-7 0 0Z" /> : <circle r={kind === 'from' ? 7.5 : 6} />}
            {kind === 'to' ? <circle className="is-eye" cy="-19" r="3.6" /> : null}
            {text && name ? <text x={name.x} y={name.y} textAnchor={name.anchor}>{text}</text> : null}
          </g>
        ); })}
      </svg>
      <p className={`bus-rose is-${emptyCorner(rest, WIDTH, [...drawn.marks, ...drawn.dots].map(({ at }) => at))}`} aria-hidden="true"><span>{lake}</span><i /><span>{up}</span></p>
    </div>
  );
}
