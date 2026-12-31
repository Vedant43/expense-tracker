import type { SavingsEntry } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';

export async function insertSavings(
  tx: Transaction,
  userId: string,
  entry: SavingsEntry,
): Promise<void> {
  await tx.query(
    `INSERT INTO savings_moves (id, happened_at, amount, direction, how, subcategory_id,
                                account_id, to_account_id, description, user_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [...toColumns(entry), userId],
  );
}

export async function updateSavings(tx: Transaction, entry: SavingsEntry): Promise<void> {
  await tx.query(
    `UPDATE savings_moves
        SET happened_at = $2, amount = $3, direction = $4, how = $5, subcategory_id = $6,
            account_id = $7, to_account_id = $8, description = $9, version = version + 1
      WHERE id = $1`,
    toColumns(entry),
  );
}

/** In the order both statements use: $1 to $9. */
const toColumns = (entry: SavingsEntry) => [
  entry.id,
  entry.happenedAt,
  entry.amount,
  entry.direction,
  entry.how,
  entry.subcategoryId,
  entry.accountId,
  entry.toAccountId,
  entry.description,
];
