import type { TransferEntry } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';

export async function insertTransfer(
  tx: Transaction,
  userId: string,
  entry: TransferEntry,
): Promise<void> {
  await tx.query(
    `INSERT INTO transfers (id, happened_at, amount, from_account_id, to_account_id,
                            description, user_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [...toColumns(entry), userId],
  );
}

export async function updateTransfer(tx: Transaction, entry: TransferEntry): Promise<void> {
  await tx.query(
    `UPDATE transfers
        SET happened_at = $2, amount = $3, from_account_id = $4, to_account_id = $5,
            description = $6, version = version + 1
      WHERE id = $1`,
    toColumns(entry),
  );
}

/** In the order both statements use: $1 to $6. */
const toColumns = (entry: TransferEntry) => [
  entry.id,
  entry.happenedAt,
  entry.amount,
  entry.accountId,
  entry.toAccountId,
  entry.description,
];
