import { checkLedger, ME } from '../../money/index.ts';
import type { Refund } from '../../shared/api.ts';
import {
  isDuplicateKeyError,
  runAsUser,
  type Database,
  type Transaction,
} from '../database/connection.ts';
import { getPeopleOn } from '../entries/checkChoices.ts';
import { settleOverpaid, type OverpaymentDecision } from '../entries/overpaid.ts';
import { findEntry } from '../entries/queries.ts';
import { RequestError } from '../errors.ts';
import { loadLedger, toMoneyRefund } from '../overview/ledger.ts';
import { lockPeople } from '../settlements/service.ts';

/** Records a refund. Sending the same one again changes nothing. */
export async function saveRefund(
  database: Database,
  userId: string,
  refund: Refund,
  decision: OverpaymentDecision,
): Promise<void> {
  try {
    await runAsUser(database, userId, async (tx) => {
      await lockBill(tx, refund.billId);
      const [saved] = await tx.query('SELECT 1 FROM refunds WHERE id = $1', [refund.id]);
      if (saved) return;

      await checkAccount(tx, refund.accountId);
      await checkRefund(tx, refund);
      await insertRefund(tx, userId, refund);
      // Somebody may have paid their share before it became smaller.
      await settleOverpaid(tx, userId, refund.billId, decision);
    });
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    throw new RequestError(409, 'ID_TAKEN', 'This refund could not be saved. Start a new one.');
  }
}

export async function deleteRefund(
  database: Database,
  userId: string,
  id: string,
  decision: OverpaymentDecision,
): Promise<void> {
  await runAsUser(database, userId, async (tx) => {
    const [refund] = await tx.query<{ bill_id: string }>(
      'SELECT bill_id FROM refunds WHERE id = $1',
      [id],
    );
    if (!refund) return; // Already deleted, which is what was asked for.
    await lockBill(tx, refund.bill_id);
    await tx.query('DELETE FROM refunds WHERE id = $1', [id]);
    await settleOverpaid(tx, userId, refund.bill_id, decision);
  });
}

/** Makes changes to one bill, and to the debts on it, take turns. */
async function lockBill(tx: Transaction, billId: string): Promise<void> {
  await tx.query('SELECT 1 FROM bills WHERE id = $1 FOR UPDATE', [billId]);
  const bill = await findEntry(tx, 'expense', billId);
  if (!bill) {
    throw new RequestError(404, 'NOT_FOUND', 'The original expense no longer exists.');
  }
  await lockPeople(tx, getPeopleOn(bill));
}

async function checkAccount(tx: Transaction, accountId: string | null): Promise<void> {
  if (!accountId) return;
  const [account] = await tx.query('SELECT 1 FROM accounts WHERE id = $1 AND NOT archived', [
    accountId,
  ]);
  if (account) return;
  throw new RequestError(400, 'BAD_ACCOUNT', 'This account is no longer available.', 'accountId');
}

async function checkRefund(tx: Transaction, refund: Refund): Promise<void> {
  const { ledger } = await loadLedger(tx);
  const bill = ledger.bills.find(({ id }) => id === refund.billId);
  const people = new Set([ME, ...(bill?.shares.map(({ person }) => person) ?? [])]);
  const onRefund = [refund.receivedBy, ...refund.shareReductions.map(({ person }) => person)];
  if (!onRefund.every((person) => people.has(person))) {
    throw new RequestError(400, 'BAD_PERSON', 'Somebody on this refund is not on the expense.');
  }

  ledger.refunds.push(toMoneyRefund(refund));
  const problem = checkLedger(ledger, refund.happenedAt.slice(0, 10)).find(
    ({ id, code }) => id === refund.id || (id === refund.billId && code !== 'FUTURE_DATE'),
  );
  if (!problem) return;
  const field = problem.code === 'ACCOUNT_REQUIRED' ? 'accountId' : 'amount';
  throw new RequestError(400, 'BAD_REFUND', problem.message, field);
}

async function insertRefund(tx: Transaction, userId: string, refund: Refund): Promise<void> {
  const { id, billId, happenedAt, amount, receivedBy, accountId, shareReductions } = refund;
  const toPersonId = (person: string) => (person === ME ? null : person);
  await tx.query(
    `INSERT INTO refunds (user_id, id, bill_id, happened_at, received_by, account_id, amount)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [userId, id, billId, happenedAt, toPersonId(receivedBy), accountId, amount],
  );
  for (const reduction of shareReductions) {
    await tx.query(
      'INSERT INTO refund_shares (user_id, refund_id, person_id, amount) VALUES ($1, $2, $3, $4)',
      [userId, id, toPersonId(reduction.person), reduction.amount],
    );
  }
}
