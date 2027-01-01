/** A picture of the street (public/calle): AVIF, and WebP for the telephones that do not read it. Decorative always: the words beside it say what it shows. */
export function Pic({ name, width, height, className, first = false }: { name: string; width: number; height: number; className?: string; /** Seen on arrival: asked for at once. */ first?: boolean }) {
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={`/calle/${name}.avif`} />
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized, served from /public */}
      <img src={`/calle/${name}.webp`} width={width} height={height} alt="" decoding="async" loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : undefined} />
    </picture>
  );
}
