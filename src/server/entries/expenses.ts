import type { ExpenseEntry } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';

/** An expense that is only mine is a bill with one category, one share and one payment. */
export async function insertExpense(
  tx: Transaction,
  userId: string,
  entry: ExpenseEntry,
): Promise<void> {
  const { id, happenedAt, amount, description, place, notes, subcategoryId, accountId } = entry;
  await tx.query(
    `INSERT INTO bills (user_id, id, happened_at, total, description, place, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [userId, id, happenedAt, amount, description, place, notes],
  );
  await tx.query(
    `INSERT INTO bill_lines (user_id, id, bill_id, position, subcategory_id, amount)
     VALUES ($1, gen_random_uuid(), $2, 1, $3, $4)`,
    [userId, id, subcategoryId, amount],
  );
  await tx.query(
    `INSERT INTO bill_shares (user_id, bill_id, position, amount)
     VALUES ($1, $2, 1, $3)`,
    [userId, id, amount],
  );
  await tx.query(
    `INSERT INTO bill_payments (user_id, bill_id, position, account_id, amount)
     VALUES ($1, $2, 1, $3, $4)`,
    [userId, id, accountId, amount],
  );
}

export async function updateExpense(tx: Transaction, entry: ExpenseEntry): Promise<void> {
  const { id, happenedAt, amount, description, place, notes, subcategoryId, accountId } = entry;
  await tx.query(
    `UPDATE bills
        SET happened_at = $2, total = $3, description = $4, place = $5, notes = $6,
            version = version + 1
      WHERE id = $1`,
    [id, happenedAt, amount, description, place, notes],
  );
  await tx.query(
    `UPDATE bill_lines
        SET subcategory_id = $2, amount = $3
      WHERE bill_id = $1`,
    [id, subcategoryId, amount],
  );
  await tx.query('UPDATE bill_shares SET amount = $2 WHERE bill_id = $1', [id, amount]);
  await tx.query(
    `UPDATE bill_payments
        SET account_id = $2, amount = $3
      WHERE bill_id = $1`,
    [id, accountId, amount],
  );
}
