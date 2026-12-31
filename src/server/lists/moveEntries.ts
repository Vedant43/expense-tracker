import type { MovedEntries } from '../../shared/api.ts';
import { runAsUser, type Database, type Transaction } from '../database/connection.ts';
import { notFound, RequestError } from '../errors.ts';

/** Gives every entry of one subcategory to another, so the first can be deleted. */
export async function moveEntries(
  database: Database,
  userId: string,
  fromId: string,
  toId: string,
): Promise<MovedEntries> {
  return runAsUser(database, userId, async (tx) => {
    const rows = await tx.query<{ kind: string }>(
      'SELECT kind FROM subcategories WHERE id IN ($1, $2)',
      [fromId, toId],
    );
    if (rows.length !== 2) throw notFound();
    if (rows[0]!.kind !== rows[1]!.kind) {
      const message = 'Choose a subcategory of the same kind.';
      throw new RequestError(400, 'INVALID', message, 'toId');
    }

    let count = await moveBillLines(tx, fromId, toId);
    for (const table of ['treats_received', 'money_in', 'savings_moves']) {
      // A new version stops a device that still shows the old one from undoing this.
      const moved = await tx.query(
        `UPDATE ${table} SET subcategory_id = $2, version = version + 1
          WHERE subcategory_id = $1 RETURNING id`,
        [fromId, toId],
      );
      count += moved.length;
    }
    return { count };
  });
}

async function moveBillLines(tx: Transaction, fromId: string, toId: string): Promise<number> {
  const bills = await tx.query<{ id: string }>(
    `UPDATE bills SET version = version + 1
      WHERE id IN (SELECT bill_id FROM bill_lines WHERE subcategory_id = $1) RETURNING id`,
    [fromId],
  );
  const billIds = bills.map(({ id }) => id);
  await tx.query('UPDATE bill_lines SET subcategory_id = $2 WHERE subcategory_id = $1', [
    fromId,
    toId,
  ]);

  // A bill that was divided between the two now has two lines for one subcategory.
  // The first line takes the amount of the second.
  const sameSubcategory = `
        first.bill_id = second.bill_id AND first.position < second.position
    AND first.subcategory_id = $2 AND second.subcategory_id = $2
    AND first.bill_id = ANY ($1::uuid[])`;
  await tx.query(
    `UPDATE bill_lines first SET amount = first.amount + second.amount
       FROM bill_lines second WHERE ${sameSubcategory}`,
    [billIds, toId],
  );
  await tx.query(`DELETE FROM bill_lines second USING bill_lines first WHERE ${sameSubcategory}`, [
    billIds,
    toId,
  ]);
  return billIds.length;
}
