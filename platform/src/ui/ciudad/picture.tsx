import { MINIATURE, MINIATURE_WIDTH } from './places';
import type { HouseKey } from '@/ui/plaza/houses';

/** A picture of the city (public/ciudad): AVIF, and WebP for the telephones that do not read it. Decorative always: the words beside it say what it shows. */
export function Shot({ name, width, height, className, first = false }: { name: string; width: number; height: number; className?: string; /** Seen on arrival: asked for at once. */ first?: boolean }) {
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={`/ciudad/${name}.avif`} />
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized, served from /public */}
      <img src={`/ciudad/${name}.webp`} width={width} height={height} alt="" decoding="async" loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : undefined} />
    </picture>
  );
}

const SMALL = 280;
/** One of the fifteen places, by itself: small in a list, whole at the head of its page. */
export function Miniature({ house, small = false, first = false, className }: { house: HouseKey; small?: boolean; first?: boolean; className?: string }) {
  const width = small ? SMALL : MINIATURE_WIDTH;
  return <Shot className={className} name={`lugar-${house}${small ? `-${SMALL}` : ''}`} width={width} height={Math.round((MINIATURE[house] * width) / MINIATURE_WIDTH)} first={first} />;
}
