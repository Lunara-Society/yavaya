/** Which films are still to be brought, and which files on the shelf are of no use any more. */
export type Film = { file: string; bytes: number };
export type Films = Record<string, Film>;
export type Kept = { name: string; bytes: number };

/** A film counts as kept only when it is whole: one that was cut short weighs less than it should. */
export const whole = (film: Film, kept: readonly Kept[]): boolean => kept.some(({ name, bytes }) => name === film.file && bytes === film.bytes);

export function toBring(films: Films, inside: (key: string) => boolean, kept: readonly Kept[]): Film[] {
  return Object.entries(films).flatMap(([key, film]) => (inside(key) || whole(film, kept) ? [] : [film]));
}

/** Films that were replaced, or that now come inside the app, and pieces of a download that never ended. */
export function toDrop(films: Films, inside: (key: string) => boolean, kept: readonly Kept[]): string[] {
  const wanted = new Set(Object.entries(films).flatMap(([key, film]) => (inside(key) ? [] : [film.file])));
  return kept.filter(({ name }) => !wanted.has(name)).map(({ name }) => name);
}
