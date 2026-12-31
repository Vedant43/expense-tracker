import type { ExpenseEntry } from '../../shared/api.ts';
import { getUnlistedAmount } from '../../shared/items.ts';
import { RequestError } from '../errors.ts';

/** Item prices describe the bill. When all of them are known, they must add up to it. */
export function checkItems({ items, amount }: ExpenseEntry): void {
  const refuse = (message: string) => {
    throw new RequestError(400, 'BAD_ITEMS', message, 'items');
  };
  if (items.some((item) => !item.isAdjustment && item.amount !== null && item.amount < 0)) {
    refuse('The price of an item cannot be negative.');
  }
  if (getUnlistedAmount(items, amount)) {
    refuse('The items do not add up to the amount. Correct a price, or leave one empty.');
  }
}
