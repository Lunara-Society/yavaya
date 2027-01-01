/**
 * Looking at a design before everybody else does (docs/LOOK.md, "Seeing it first"). The link `/?mirar=ciudad` shows the night
 * city in that browser while its switch is still off for the rest; `/?mirar=no` puts it back. It changes nothing but colours and
 * pictures, so whoever finds the link may look too: there is nothing behind it to protect.
 */
export const LOOK_PARAM = 'mirar';
export const LOOK_COOKIE = 'yav_mirar';
/** From the middleware to the pages. What a browser sends by this name is thrown away. */
export const LOOK_HEADER = 'x-mirar';
export const LOOK_MAX_AGE = 60 * 60 * 24 * 60;
const CITY = 'ciudad';

export type LookVisit = 'arrives' | 'stays' | 'leaves' | null;
export function lookVisit({ param, cookie }: { param: string | null; cookie: string | undefined }): LookVisit {
  if (param === CITY) return 'arrives';
  if (param === 'no') return 'leaves';
  return cookie === CITY ? 'stays' : null;
}
export const LOOK_VALUE = CITY;
