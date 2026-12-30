import type { MoneyInEntry } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';

export async function insertMoneyIn(
  tx: Transaction,
  userId: string,
  entry: MoneyInEntry,
): Promise<void> {
  await tx.query(
    `INSERT INTO money_in (id, happened_at, amount, account_id, subcategory_id,
                           received_from, description, notes, user_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [...toColumns(entry), userId],
  );
}

export async function updateMoneyIn(tx: Transaction, entry: MoneyInEntry): Promise<void> {
  await tx.query(
    `UPDATE money_in
        SET happened_at = $2, amount = $3, account_id = $4, subcategory_id = $5,
            received_from = $6, description = $7, notes = $8, version = version + 1
      WHERE id = $1`,
    toColumns(entry),
  );
}

/** In the order both statements use: $1 to $8. */
const toColumns = (entry: MoneyInEntry) => [
  entry.id,
  entry.happenedAt,
  entry.amount,
  entry.accountId,
  entry.subcategoryId,
  entry.receivedFrom,
  entry.description,
  entry.notes,
];
