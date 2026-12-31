import type { ExpenseEntry, SplitPart } from '../../shared/api.ts';
import { ME } from '../../money/index.ts';
import type { Transaction } from '../database/connection.ts';
import { insertItems, insertLines } from './expenseDetails.ts';
import { saveTags } from './tags.ts';

/** An expense is a bill with its categories, and a share and payment for each person. */
export async function insertExpense(
  tx: Transaction,
  userId: string,
  entry: ExpenseEntry,
): Promise<void> {
  const { id, happenedAt, amount, description, place, notes, loanId } = entry;
  await tx.query(
    `INSERT INTO bills (user_id, id, happened_at, total, description, place, notes, loan_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [userId, id, happenedAt, amount, description, place, notes, loanId],
  );
  await insertLines(tx, userId, entry);
  await insertPeople(tx, userId, entry);
  await insertItems(tx, userId, entry);
  await saveTags(tx, userId, entry);
}

export async function updateExpense(
  tx: Transaction,
  userId: string,
  entry: ExpenseEntry,
): Promise<void> {
  const { id, happenedAt, amount, description, place, notes, loanId } = entry;
  await tx.query(
    `UPDATE bills
        SET happened_at = $2, total = $3, description = $4, place = $5, notes = $6, loan_id = $7,
            version = version + 1
      WHERE id = $1`,
    [id, happenedAt, amount, description, place, notes, loanId],
  );
  for (const table of [
    'bill_lines',
    'bill_items',
    'bill_shares',
    'bill_payments',
    'bill_companions',
  ]) {
    await tx.query(`DELETE FROM ${table} WHERE bill_id = $1`, [id]);
  }
  await insertLines(tx, userId, entry);
  await insertPeople(tx, userId, entry);
  await insertItems(tx, userId, entry);
  await saveTags(tx, userId, entry);
}

async function insertPeople(tx: Transaction, userId: string, entry: ExpenseEntry): Promise<void> {
  const { id, amount, accountId, companions } = entry;
  const parts: SplitPart[] = entry.split ?? [{ person: ME, share: amount, paid: amount }];

  for (const [position, { person, share, paid }] of parts.entries()) {
    const personId = person === ME ? null : person;
    await tx.query(
      `INSERT INTO bill_shares (user_id, bill_id, position, person_id, amount)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, id, position, personId, share],
    );
    if (paid === 0) continue;
    await tx.query(
      `INSERT INTO bill_payments (user_id, bill_id, position, person_id, account_id, amount)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId, id, position, personId, person === ME ? accountId : null, paid],
    );
  }
  for (const personId of companions) {
    await tx.query(
      'INSERT INTO bill_companions (user_id, bill_id, person_id) VALUES ($1, $2, $3)',
      [userId, id, personId],
    );
  }
}
