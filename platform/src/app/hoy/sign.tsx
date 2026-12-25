/** A stall on a corner, with today's blackboard in front. What the chalk says is what there is; the sky is the one outside. */
const [DAWN, DUSK, NIGHT] = [6, 17, 19];
const AWNING = [0, 1, 2, 3, 4, 5, 6, 7];

export function Sign({ hour, today, lines, label }: { hour: number; today: string; lines: readonly string[]; label: string }) {
  const sky = hour < DAWN || hour >= NIGHT ? 'is-night' : hour >= DUSK ? 'is-low' : 'is-day';
  return (
    <svg className={`hy-sign ${sky}`} viewBox="0 0 400 220" role="img" aria-label={label}>
      <rect className="hy-sky" width="400" height="220" />
      <circle className="hy-sun" cx="336" cy="46" r="19" />
      <path className="hy-far" d="M0 122 58 74l40 30 46-52 66 62 42-30 60 44 88-34v60H0z" />
      <path className="hy-street" d="M0 158h400v62H0z" />
      <path className="hy-curb" d="M0 158h400" />
      {/* The stall. */}
      <g>
        <path className="hy-post" d="M30 62v108M186 62v108" />
        <path className="hy-back" d="M34 70h148v62H34z" />
        <path className="hy-counter" d="M24 124h168v48H24z" />
        <path className="hy-plank" d="M24 140h168M24 156h168" />
        <path className="hy-pot" d="M52 100h40v20a5 5 0 0 1-5 5H57a5 5 0 0 1-5-5z" /><path className="hy-lid" d="M48 100h48M72 100v-7" />
        <path className="hy-basket" d="M112 108h50l-6 17h-38z" /><path className="hy-bread" d="M116 108c2-9 14-9 15 0m0 0c2-10 15-10 16 0m-1 0c2-8 12-8 14 0" />
        <path className="hy-bulb" d="M108 58v16" /><circle className="hy-light" cx="108" cy="80" r="6" />
        {AWNING.map((i) => <path key={i} className={i % 2 ? 'hy-pale' : 'hy-red'} d={`M${18 + i * 22.5} 40h22.5l${(i - 3.5) * 1.4} 24a11.6 8 0 0 1-23.5 0z`} />)}
      </g>
      {/* The blackboard. */}
      <path className="hy-leg" d="M222 206l12-126M372 206 360 80" />
      <rect className="hy-frame" x="226" y="70" width="142" height="124" rx="4" />
      <rect className="hy-board" x="233" y="77" width="128" height="110" rx="2" />
      <text className="hy-chalk is-today" x="297" y="112" textAnchor="middle">{today}</text>
      <path className="hy-stroke" d="M262 122c20 4 48-3 70 1" />
      {lines.map((line, i) => <text key={line} className="hy-chalk" x="297" y={147 + i * 24} textAnchor="middle">{line}</text>)}
    </svg>
  );
}
