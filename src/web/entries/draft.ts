import type { Entry, ExpenseEntry, MoneyInEntry, TransferEntry } from '../../shared/api.ts';
import { localNow } from '../localTime.ts';

/** An entry being filled in. The amount stays as typed until it is saved. */
export type Draft<SavedEntry extends Entry> = Omit<SavedEntry, 'amount'> & { amount: string };
export type AnyDraft = Draft<ExpenseEntry> | Draft<MoneyInEntry> | Draft<TransferEntry>;

/** Accepts "1,500". Anything unclear, such as "12.5", is left for the server to refuse. */
export function parseAmount(text: string): number {
  return Number(text.replace(/[,\s]/g, ''));
}

export function toDraft(entry: Entry): AnyDraft {
  return { ...entry, amount: String(entry.amount) };
}

/** A new entry with the same details, dated now. */
export function toRepeatDraft(entry: Entry): AnyDraft {
  return { ...toDraft(entry), id: crypto.randomUUID(), version: 0, happenedAt: localNow() };
}
