import { moneyFor } from '@/ui/mercadito/ready';

/** The money of an amount: the one they said, or the one of where they live. A lone "$" is pesos in Mexico and dollars in the rest. */
export function moneyOf(said: string | undefined, local: string | null): string | undefined {
  if (said === '$') return moneyFor('$', local ?? '');
  return said ?? local ?? undefined;
}
