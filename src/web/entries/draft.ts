import type { Entry } from '../../shared/api.ts';

/** An entry being filled in. The amount stays as typed until it is saved. */
export type Draft<SavedEntry extends Entry> = Omit<SavedEntry, 'amount'> & { amount: string };

/** Accepts "1,500". Anything unclear, such as "12.5", is left for the server to refuse. */
export function parseAmount(text: string): number {
  return Number(text.replace(/[,\s]/g, ''));
}
