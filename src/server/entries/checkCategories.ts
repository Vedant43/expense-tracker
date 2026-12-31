import type { ExpenseEntry } from '../../shared/api.ts';
import { getMainAmount } from '../../shared/categories.ts';
import { RequestError } from '../errors.ts';

/** Checks how an expense is divided between categories. */
export function checkCategories(entry: ExpenseEntry): void {
  const refuse = (message: string) => {
    throw new RequestError(400, 'BAD_CATEGORIES', message, 'otherCategories');
  };
  const ids = [entry.subcategoryId, ...entry.otherCategories.map((other) => other.subcategoryId)];
  if (new Set(ids).size < ids.length) refuse('Choose each subcategory only once.');
  if (getMainAmount(entry) <= 0) refuse('The other categories must cost less than the whole bill.');
}
