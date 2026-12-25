import { plain } from '../guides/listen';
import { firstOf, words } from './text';

/** "¿Qué tengo hoy?", "mis recordatorios": what they asked her to keep, and not advice on how to put a day in order. */
export type AgendaDay = 'today' | 'tomorrow' | 'all';
const WAYS: ReadonlyArray<readonly [AgendaDay, readonly string[]]> = [
  ['tomorrow', ['que tengo manana', 'que tengo para manana', 'que me toca manana', 'que tengo que hacer manana', 'que hay para manana', 'what do i have tomorrow']],
  ['today', ['que tengo hoy', 'que tengo para hoy', 'que me toca hoy', 'que tengo que hacer hoy', 'que hay para hoy', 'what do i have today', 'my day today']],
  ['all', ['mis recordatorios', 'que recordatorios tengo', 'cuales son mis recordatorios', 'que me tienes que recordar', 'que tengo pendiente', 'que citas tengo', 'my reminders', 'what reminders do i have']],
];
/** Longer than this, they are telling something else: "¿qué tengo hoy que me duele la cabeza?". */
const SHORT = 8;
export function agendaIn(text: string): AgendaDay | null {
  const said = words(text).map((word) => plain(word));
  return said.length > SHORT || said.includes('duele') ? null : WAYS.find(([, ways]) => firstOf(said, ways))?.[0] ?? null;
}
