import type {
  Entry,
  ExpenseEntry,
  MoneyInEntry,
  SavingsEntry,
  TransferEntry,
  TreatEntry,
} from '../../shared/api.ts';
import { ME } from '../../money/index.ts';
import { localNow } from '../localTime.ts';
import { newId } from '../newId.ts';

/** An entry being filled in. The amount stays as typed until it is saved. */
export type Draft<SavedEntry extends Entry> = Omit<SavedEntry, 'amount'> & { amount: string };
export type AnyDraft =
  | Draft<ExpenseEntry>
  | Draft<TreatEntry>
  | Draft<MoneyInEntry>
  | Draft<SavingsEntry>
  | Draft<TransferEntry>;

/** Accepts "1,500". Anything unclear, such as "12.5", is left for the server to refuse. */
export function parseAmount(text: string): number {
  return Number(text.replace(/[,\s]/g, ''));
}

export function toDraft(entry: Entry): AnyDraft {
  return { ...entry, amount: entry.amount === null ? '' : String(entry.amount) };
}

/** A new entry with the same details, dated now. */
export function toRepeatDraft(entry: Entry): AnyDraft {
  return { ...toDraft(entry), id: newId(), version: 0, happenedAt: localNow() };
}

/** What is sent to the server. */
export function toEntry(draft: AnyDraft): Entry {
  const amount = parseAmount(draft.amount);
  switch (draft.type) {
    case 'expense': {
      const iPaidNothing = draft.split?.some(({ person, paid }) => person === ME && paid === 0);
      // A row that was added but never filled in is not an item.
      const items = draft.items.filter(({ name, amount: price }) => name.trim() || price);
      return { ...draft, amount, items, accountId: iPaidNothing ? null : draft.accountId };
    }
    case 'treat':
      return { ...draft, amount: draft.amount.trim() === '' ? null : amount };
    default:
      return { ...draft, amount };
  }
}
