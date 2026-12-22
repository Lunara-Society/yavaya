/** What is said goes on after what was already written, as somebody writing it down would. */
const ENDS_SENTENCE = /[.!?…]$/; // "Tengo una bici." ends; "Tengo una bici," goes on. https://regex101.com/?regex=%5B.!%3F%E2%80%A6%5D%24
const capital = (text: string): string => text.charAt(0).toLocaleUpperCase('es') + text.slice(1);

export function goOn(written: string, said: string): string {
  const before = written.trimEnd();
  const now = said.trim();
  if (!now) return written;
  if (!before) return capital(now);
  return `${before} ${ENDS_SENTENCE.test(before) ? capital(now) : now}`;
}
