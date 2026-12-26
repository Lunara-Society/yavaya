/**
 * A turn for the calendar of the telephone (RFC 5545), with an alarm an hour before: whoever has no account is reminded by
 * their own telephone (docs/TURNS.md).
 */
export type CalendarTurn = { id: string; startsAt: Date; endsAt: Date; title: string; where: string; url: string; madeAt: Date };

/** What has a meaning of its own in that format. Matches "," ";" and "\"; rejects "a". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5C%5C%2C%3B%5D */
const SPECIAL = /[\\,;]/g;
/** New lines would begin another property. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5Cr%5Cn%5D%2B */
const LINES = /[\r\n]+/g;
const safe = (text: string): string => text.replace(LINES, ' ').replace(SPECIAL, (sign) => `\\${sign}`);
/** "20261228T160000Z". Matches the "-", ":" and ".000" of an ISO date; rejects its digits. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B-%3A%5D%7C%5C.%5Cd%7B3%7D */
const NOT_DIGITS = /[-:]|\.\d{3}/g;
const stamp = (at: Date): string => at.toISOString().replace(NOT_DIGITS, '');
const LONGEST = 74;
/** No line is longer than 75 bytes: the rest goes on the next one, after a space. Cut by whole characters, never through an "ñ". */
function folded(line: string): string {
  const bytes = new TextEncoder();
  const parts: string[] = [];
  let part = '';
  for (const letter of line) {
    if (bytes.encode(part + letter).length > (parts.length ? LONGEST - 1 : LONGEST)) { parts.push(part); part = ''; }
    part += letter;
  }
  return [...parts, part].join('\r\n ');
}
export function calendarFile({ id, startsAt, endsAt, title, where, url, madeAt }: CalendarTurn): string {
  return `${[
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yavaya//Turnos//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${id}@yavaya.lat`, `DTSTAMP:${stamp(madeAt)}`, `DTSTART:${stamp(startsAt)}`, `DTEND:${stamp(endsAt)}`, `SUMMARY:${safe(title)}`, ...(where ? [`LOCATION:${safe(where)}`] : []), `URL:${url}`, `DESCRIPTION:${safe(url)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${safe(title)}`, 'TRIGGER:-PT1H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ].map(folded).join('\r\n')}\r\n`;
}
