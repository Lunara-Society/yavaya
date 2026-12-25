/** What the page of prices draws, all of it from the prices themselves: a line never says more than the months that were read. */
type Point = { month: string; amount: number };
/** What the line says at its two ends: how much, and when. */
type End = { amount: string; month: string };
type Way = 'up' | 'down' | 'same';

export function Arrow({ way }: { way: Way }) {
  return <svg className="pz-arrow" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d={way === 'up' ? 'M8 13V3M3.5 7.5 8 3l4.5 4.5' : way === 'down' ? 'M8 3v10M3.5 8.5 8 13l4.5-4.5' : 'M3 8h10'} /></svg>;
}

/** The last months of one thing. Every line uses its own height: they say how each one moved, and not which one is dearer. */
export function Line({ points, big = false, label, ends }: { points: readonly Point[]; big?: boolean; label?: string; ends?: [End, End] }) {
  if (points.length < 3) return <span className="pz-line" aria-hidden="true" />;
  const [w, h, edge] = big ? [600, 150, 10] : [96, 30, 4];
  const amounts = points.map(({ amount }) => amount);
  const [low, high] = [Math.min(...amounts), Math.max(...amounts)];
  // A price that hardly moves is a flat line in the middle, and not a mountain made of cents.
  const room = Math.max(high - low, high * 0.08);
  const middle = (high + low) / 2;
  const at = points.map(({ amount }, i): [number, number] => [edge + (i / (points.length - 1)) * (w - edge * 2), h / 2 - ((amount - middle) / room) * (h - edge * 2)]);
  const path = at.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const [x, y] = at[at.length - 1]!;
  return (
    <span className={big ? 'pz-line is-big' : 'pz-line'}>
      <svg viewBox={`0 0 ${w} ${h}`} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} preserveAspectRatio="none">
        {big ? <path className="pz-under" d={`${path}L${x.toFixed(1)} ${h}L${at[0]![0].toFixed(1)} ${h}Z`} /> : null}
        <path className="pz-path" d={path} pathLength={1} vectorEffect="non-scaling-stroke" />
      </svg>
      <i style={{ left: `${(x / w) * 100}%`, top: `${(y / h) * 100}%` }} aria-hidden="true" />
      {ends ? <span className="pz-ends">{ends.map(({ amount, month }) => <span key={month}><b>{amount}</b>{month}</span>)}</span> : null}
    </span>
  );
}

const [CX, CY, TURN] = [150, 176, 120];
const polar = (degrees: number, radius: number): string => { const angle = ((degrees - 90) * Math.PI) / 180; return `${(CX + Math.cos(angle) * radius).toFixed(1)} ${(CY + Math.sin(angle) * radius).toFixed(1)}`; };
/** The scale that hangs in every market. Its needle goes from what the basket cost at first to what it costs now, over the months that were read. */
export function Scale({ months, title, cost, month, each, change }: { months: readonly Point[]; title: string; cost: string; month: string; each: string; change?: string[] }) {
  const amounts = months.map(({ amount }) => amount);
  const [low, high] = [Math.min(...amounts), Math.max(...amounts)];
  const turn = (amount: number) => (high > low ? -TURN + ((amount - low) / (high - low)) * TURN * 2 : 0);
  const [from, to] = [turn(amounts[0] ?? 0), turn(amounts[amounts.length - 1] ?? 0)];
  return (
    <figure className="pz-scale" style={{ '--from': `${from.toFixed(1)}deg`, '--to': `${to.toFixed(1)}deg` } as React.CSSProperties}>
      <svg viewBox="0 0 300 330" aria-hidden="true">
        <path className="pz-hook" d="M150 8a13 13 0 1 1 13 13c-9 0-13 5-13 13v16" />
        <path className="pz-bow" d="M96 68q54-34 108 0" />
        <circle className="pz-rim" cx={CX} cy={CY} r="128" />
        <circle className="pz-face" cx={CX} cy={CY} r="116" />
        {Array.from({ length: 25 }, (_, i) => { const degrees = -TURN + (i / 24) * TURN * 2; const long = i % 6 === 0; return <path key={i} className={long ? 'pz-mark is-long' : 'pz-mark'} d={`M${polar(degrees, 108)}L${polar(degrees, long ? 92 : 99)}`} />; })}
        <g className="pz-needle"><path d={`M${CX - 4} ${CY + 24}L${CX} ${CY - 86}L${CX + 4} ${CY + 24}Z`} /></g>
        <circle className="pz-pin" cx={CX} cy={CY} r="9" />
        <path className="pz-bow" d="M112 298v18M188 298v18M92 318h116" />
      </svg>
      <figcaption><span>{title}, {month}</span><b>{cost}</b><small>{each}</small>{change?.map((line) => <em key={line}>{line}</em>)}</figcaption>
    </figure>
  );
}
