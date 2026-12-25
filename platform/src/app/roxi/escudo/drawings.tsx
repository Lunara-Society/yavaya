import type { Kind } from '@/server/domains/roxi/shield';

/** What each trap is about, on its plate and on its card. Lines on a grid of 24. */
const ICONS: Record<Kind, string> = {
  code: 'M6 11V8.5a6 6 0 0 1 12 0V11M4.5 11h15v9.5h-15zM8.5 15.8h.01M12 15.8h.01M15.5 15.8h.01',
  new_number: 'M7.5 2.5h9v19h-9zM10.2 8.6a1.9 1.9 0 1 1 2.6 1.8c-.6.3-.8.7-.8 1.4M12 14.6h.01M11 18.7h2',
  prize: 'M3.5 9h17v4h-17zM5 13h14v7.5H5zM12 9v11.5M12 9C8 9 6.8 6.8 7.6 5.2 8.6 3.3 11.4 4.4 12 9c.6-4.6 3.4-5.7 4.4-3.8C17.2 6.8 16 9 12 9z',
  parcel: 'M3.5 7.8 12 3.2l8.5 4.6v8.6L12 21l-8.5-4.6zM3.5 7.8 12 12.4l8.5-4.6M12 12.4V21M7.8 5.5l8.5 4.6v3.2',
  job: 'M3.5 8h17v11.5h-17zM9 8V5h6v3M3.5 13h17M12 12v2.4',
  loan: 'M2.8 6.5h18.4v11H2.8zM12 9.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6zM6 12h.01M18 12h.01',
  threat: 'M12 3.4 21.4 20H2.6zM12 9.6v4.8M12 17.2h.01',
  unseen: 'M2.5 12S6 5.8 12 5.8c1.7 0 3.2.5 4.5 1.2M21.5 12S18 18.2 12 18.2c-1.7 0-3.2-.5-4.5-1.2M4 20 20 4',
  sure_gain: 'M3.5 20.5h17M5.5 16.5l4.6-5 3.4 3 5.6-7M14.8 7h4.7v4.6',
  problem: 'M3 9.4 12 4l9 5.4zM5 20.5h14M6.5 9.8v7.6M10.2 9.8v7.6M13.8 9.8v7.6M17.5 9.8v7.6M4 17.6h16',
};
export const Icon = ({ kind, size = 32 }: { kind: Kind; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={ICONS[kind]} /></svg>;

/** The shape of a shield, and the ten plates that fill it: rows of three, three, two and two, narrower towards the point. */
const FORM = 'M210 20C160 48 98 54 38 44V232C38 352 118 436 210 490C302 436 382 352 382 232V44C322 54 260 48 210 20Z';
const HALF = 'M210 20V490C302 436 382 352 382 232V44C322 54 260 48 210 20Z';
type Plate = { x: number; y: number; width: number; height: number; icon: readonly [x: number, y: number, size: number] };
const PLATES: readonly Plate[] = [
  ...[0, 1].flatMap((row) => [0, 1, 2].map((column): Plate => ({ x: 36 + column * 117, y: 14 + row * 131, width: 113, height: 127, icon: [[98, 210, 322][column]!, [98, 209][row]!, 50] }))),
  ...[0, 1].map((column): Plate => ({ x: 36 + column * 175.5, y: 276, width: 171.5, height: 98, icon: [[138, 282][column]!, 322, 48] })),
  ...[0, 1].map((column): Plate => ({ x: 36 + column * 175.5, y: 378, width: 171.5, height: 116, icon: [[172, 248][column]!, 409, 40] })),
];

/** A shield of plates, one for each trap: pressed, it goes to its card. The golden ones go around this week. */
export function Shield({ kinds, golden, label, name }: { kinds: readonly Kind[]; golden: readonly Kind[]; label: string; name: (kind: Kind) => string }) {
  return (
    <svg className="es-shield" viewBox="0 0 420 510" role="group" aria-label={label}>
      <clipPath id="es-form"><path d={FORM} /></clipPath>
      <path className="es-rim" d={FORM} />
      <g clipPath="url(#es-form)">
        {kinds.map((kind, i) => {
          const { icon: [x, y, size], ...plate } = PLATES[i]!;
          return (
            <a key={kind} href={`#${kind}`} className={golden.includes(kind) ? 'es-plate is-golden' : 'es-plate'} style={{ ['--i' as string]: i }} aria-label={name(kind)}>
              <rect {...plate} />
              <svg x={x - size / 2} y={y - size / 2} width={size} height={size} viewBox="0 0 24 24"><path className="es-line" d={ICONS[kind]} /></svg>
            </a>
          );
        })}
        {/* The side away from the light. */}
        <path className="es-shade" d={HALF} />
      </g>
    </svg>
  );
}
