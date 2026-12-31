import type { TreatEntry } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';

export async function insertTreat(
  tx: Transaction,
  userId: string,
  entry: TreatEntry,
): Promise<void> {
  await tx.query(
    `INSERT INTO treats_received (id, happened_at, value, giver_id, subcategory_id,
                                  description, place, notes, user_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [...toColumns(entry), userId],
  );
}

export async function updateTreat(tx: Transaction, entry: TreatEntry): Promise<void> {
  await tx.query(
    `UPDATE treats_received
        SET happened_at = $2, value = $3, giver_id = $4, subcategory_id = $5,
            description = $6, place = $7, notes = $8, version = version + 1
      WHERE id = $1`,
    toColumns(entry),
  );
}

/** In the order both statements use: $1 to $8. */
const toColumns = (entry: TreatEntry) => [
  entry.id,
  entry.happenedAt,
  entry.amount,
  entry.giverId,
  entry.subcategoryId,
  entry.description,
  entry.place,
  entry.notes,
];
