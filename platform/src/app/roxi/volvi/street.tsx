/** The windows of the street, in the order in which they light up: first their own house, then the neighbours. All of them between 96 and 544, which is what a narrow telephone shows. */
const WINDOWS = [
  { x: 232, y: 196, w: 40, h: 50 }, { x: 368, y: 196, w: 40, h: 50 }, { x: 146, y: 208, w: 30, h: 40 }, { x: 466, y: 204, w: 30, h: 42 }, { x: 102, y: 208, w: 30, h: 40 }, { x: 510, y: 204, w: 30, h: 42 }, { x: 306, y: 122, w: 28, h: 24 },
] as const;
export const LIGHTS = WINDOWS.length;

/** A street at nightfall with a door that is already open. `lit`: how many windows have light. */
export function Street({ lit, label }: { lit: number; label: string }) {
  return (
    <svg className="vp-street" viewBox="0 0 640 330" role="img" aria-label={label} preserveAspectRatio="xMidYMax slice">
      <path className="vp-sky is-1" d="M0 0h640v330H0z" /><path className="vp-sky is-2" d="M0 74h640v256H0z" /><path className="vp-sky is-3" d="M0 124h640v206H0z" />
      {/* The volcano that is seen from almost every town of ours. */}
      <path className="vp-far" d="M0 190 96 158l64-58 26-6 20 8 78 64 92 20 110-38 154 40v80H0z" />
      {/* The neighbours. */}
      <path className="vp-wall is-a" d="M34 178h150v98H34z" /><path className="vp-roof is-a" d="M22 180 46 146h126l24 34z" />
      <path className="vp-wall is-b" d="M456 172h152v104H456z" /><path className="vp-roof is-b" d="M444 174 470 138h124l26 36z" />
      <path className="vp-door" d="M60 206h22v70H60zM562 202h22v74h-22z" />
      {/* Their house: whitewashed wall, tiles, a small window under the roof. */}
      <path className="vp-roof is-own" d="M188 170 222 100h196l34 70z" /><path className="vp-gable" d="M284 160v-34l36-24 36 24v34z" /><path className="vp-tiles" d="M212 134h72M356 134h74M202 152h82M356 152h84M192 168h256" />
      <path className="vp-wall is-own" d="M204 170h232v106H204z" /><path className="vp-base" d="M204 252h232v24H204z" />
      <path className="vp-post" d="M210 170h7v106h-7zM423 170h7v106h-7z" />
      {WINDOWS.map(({ x, y, w, h }, i) => (
        <g key={`${x}-${y}`} className="vp-window" data-lit={i < lit || undefined}>
          <path className="vp-frame" d={`M${x - 4} ${y - 4}h${w + 8}v${h + 8}h-${w + 8}z`} /><path className="vp-glass" d={`M${x} ${y}h${w}v${h}h-${w}z`} /><path className="vp-bars" d={`M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}`} />
        </g>
      ))}
      {/* The ground, and the light that comes out of the open door. */}
      <path className="vp-path" d="M0 276h640v54H0z" /><path className="vp-kerb" d="M0 276h640v7H0z" />
      <path className="vp-inside" d="M298 192h44v84h-44z" /><path className="vp-leaf" d="M298 192l-15 7v84l15-7z" /><path className="vp-spill" d="M298 276h44l34 54H270z" />
      <path className="vp-lintel" d="M292 185h56v7h-56z" />
      {/* What they carried. */}
      <g className="vp-pack"><path className="is-body" d="M352 262c0-11 6-16 15-16s15 5 15 16v30h-30z" /><path className="is-pocket" d="M356 274h22v14h-22z" /><path className="is-strap" d="M361 247c0-9 12-9 12 0M356 262h22" /></g>
    </svg>
  );
}
