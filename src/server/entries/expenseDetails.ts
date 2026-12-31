import type { ExpenseEntry } from '../../shared/api.ts';
import { getMainAmount } from '../../shared/categories.ts';
import type { Transaction } from '../database/connection.ts';

/** One line for each category. The main category comes first and takes what is left. */
export async function insertLines(
  tx: Transaction,
  userId: string,
  entry: ExpenseEntry,
): Promise<void> {
  const mainLine = { subcategoryId: entry.subcategoryId, amount: getMainAmount(entry) };
  for (const [index, line] of [mainLine, ...entry.otherCategories].entries()) {
    await tx.query(
      `INSERT INTO bill_lines (user_id, id, bill_id, position, subcategory_id, amount)
       VALUES ($1, gen_random_uuid(), $2, $3, $4, $5)`,
      [userId, entry.id, index + 1, line.subcategoryId, line.amount],
    );
  }
}

export async function insertItems(
  tx: Transaction,
  userId: string,
  { id, items }: ExpenseEntry,
): Promise<void> {
  for (const [position, { name, amount, isAdjustment }] of items.entries()) {
    await tx.query(
      `INSERT INTO bill_items (user_id, bill_id, position, name, amount, is_adjustment)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId, id, position, name, amount, isAdjustment],
    );
  }
}
