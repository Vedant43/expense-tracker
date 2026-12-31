import { checkLedger, overpayments, type Ledger } from '../../money/index.ts';
import type { Payment, PaymentAllocation, SetOff, Settlement } from '../../shared/api.ts';
import {
  isDuplicateKeyError,
  runAsUser,
  type Database,
  type Transaction,
} from '../database/connection.ts';
import { notFound, RequestError } from '../errors.ts';
import { addSettlement, loadLedger } from '../overview/ledger.ts';

const TABLES: Record<Settlement['type'], string> = {
  payment: 'settlements',
  set_off: 'offsets',
  forgiveness: 'forgiven_debts',
};

/** Records a settlement. Sending the same one again changes nothing. */
export async function saveSettlement(
  database: Database,
  userId: string,
  settlement: Settlement,
): Promise<void> {
  try {
    await runAsUser(database, userId, async (tx) => {
      await lockPeople(tx, [settlement.personId]);
      const { id, type } = settlement;
      const [saved] = await tx.query(`SELECT id FROM ${TABLES[type]} WHERE id = $1`, [id]);
      if (saved) return;

      await checkPersonAndAccount(tx, settlement);
      const { ledger } = await loadLedger(tx);
      checkSettlement(ledger, settlement);
      await insertSettlement(tx, userId, settlement);
    });
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    throw new RequestError(409, 'ID_TAKEN', 'This could not be saved. Start a new one.');
  }
}

/** Changes what a payment is for, which is how its credit is used for another bill. */
export async function reallocatePayment(
  database: Database,
  userId: string,
  id: string,
  allocations: PaymentAllocation[],
): Promise<void> {
  await runAsUser(database, userId, async (tx) => {
    const [saved] = await tx.query<{ person_id: string }>(
      'SELECT person_id FROM settlements WHERE id = $1',
      [id],
    );
    if (!saved) throw notFound();
    await lockPeople(tx, [saved.person_id]);

    const { ledger, settlements } = await loadLedger(tx);
    const payment = settlements.find((settlement) => settlement.id === id);
    if (payment?.type !== 'payment') throw notFound();
    ledger.settlements = ledger.settlements.filter((settlement) => settlement.id !== id);
    checkSettlement(ledger, { ...payment, allocations });

    await tx.query('DELETE FROM settlement_allocations WHERE settlement_id = $1', [id]);
    await insertAllocations(tx, userId, id, allocations);
  });
}

export async function deleteSettlement(
  database: Database,
  userId: string,
  type: Settlement['type'],
  id: string,
): Promise<void> {
  await runAsUser(database, userId, async (tx) => {
    const [paidBack] = await tx.query(
      'SELECT 1 FROM settlement_allocations WHERE credit_settlement_id = $1 LIMIT 1',
      [id],
    );
    if (paidBack) {
      const message = 'Credit from this payment was paid back. Delete that payment first.';
      throw new RequestError(409, 'CREDIT_USED', message);
    }
    await tx.query(`DELETE FROM ${TABLES[type]} WHERE id = $1`, [id]);
  });
}

/** Makes changes to the same person's debts take turns, so no debt is settled twice. */
export async function lockPeople(tx: Transaction, personIds: string[]): Promise<void> {
  await tx.query('SELECT id FROM people WHERE id = ANY ($1::uuid[]) ORDER BY id FOR UPDATE', [
    personIds,
  ]);
}

async function checkPersonAndAccount(tx: Transaction, settlement: Settlement): Promise<void> {
  const [person] = await tx.query('SELECT 1 FROM people WHERE id = $1', [settlement.personId]);
  if (!person) {
    throw new RequestError(400, 'BAD_PERSON', 'This person is no longer in your list.');
  }
  if (settlement.type !== 'payment') return;
  const [account] = await tx.query('SELECT 1 FROM accounts WHERE id = $1 AND NOT archived', [
    settlement.accountId,
  ]);
  if (!account) {
    throw new RequestError(400, 'BAD_ACCOUNT', 'This account is no longer available.', 'accountId');
  }
}

function checkSettlement(ledger: Ledger, settlement: Settlement): void {
  const refuse = (message: string) => {
    throw new RequestError(400, 'BAD_SETTLEMENT', message, 'allocations');
  };
  addSettlement(ledger, settlement);

  const problems = checkLedger(ledger, settlement.happenedAt.slice(0, 10));
  // Paying back too much credit is reported on the payment the credit came from.
  const problem = problems.find(
    ({ id, code }) => id === settlement.id || code === 'CREDIT_OVERPAID',
  );
  if (problem) refuse(problem.message);

  const billIds = getBillIds(settlement);
  const isTooMuch = overpayments(ledger).some(
    ({ billId, person }) => person === settlement.personId && billIds.includes(billId),
  );
  if (isTooMuch) refuse('This is more than what is left on one of the bills.');
}

function getBillIds(settlement: Settlement): string[] {
  switch (settlement.type) {
    case 'payment':
      return settlement.allocations.filter(({ kind }) => kind === 'bill').map(({ id }) => id);
    case 'set_off':
      return [...settlement.theyOweMe, ...settlement.iOweThem].map(({ billId }) => billId);
    case 'forgiveness':
      return [settlement.billId];
  }
}

async function insertSettlement(
  tx: Transaction,
  userId: string,
  settlement: Settlement,
): Promise<void> {
  switch (settlement.type) {
    case 'payment':
      return insertPayment(tx, userId, settlement);
    case 'set_off':
      return insertSetOff(tx, userId, settlement);
    case 'forgiveness': {
      const { id, happenedAt, billId, personId, amount } = settlement;
      await tx.query(
        `INSERT INTO forgiven_debts (user_id, id, happened_at, bill_id, person_id, amount)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [userId, id, happenedAt, billId, personId, amount],
      );
    }
  }
}

/**
 * Saves what the money rules changed: payments they added, and what existing
 * payments are for. The amount, date and account of a payment never change.
 */
export async function replacePayments(
  tx: Transaction,
  userId: string,
  before: Ledger['settlements'],
  after: Ledger['settlements'],
  localNow: string,
): Promise<void> {
  const savedIds = new Set(before.map(({ id }) => id));
  for (const settlement of after.filter((item) => !before.includes(item))) {
    const { id, person, direction, accountId, amount } = settlement;
    const allocations = settlement.allocations.map(
      ({ target, amount: part }): PaymentAllocation => ({
        kind: target.kind,
        id: target.kind === 'bill' ? target.billId : target.settlementId,
        amount: part,
      }),
    );
    if (savedIds.has(id)) {
      await tx.query('DELETE FROM settlement_allocations WHERE settlement_id = $1', [id]);
      await insertAllocations(tx, userId, id, allocations);
      continue;
    }
    const base = { type: 'payment' as const, id, happenedAt: localNow, personId: person };
    await checkPersonAndAccount(tx, { ...base, direction, accountId, amount, allocations });
    await insertPayment(tx, userId, { ...base, direction, accountId, amount, allocations });
  }
}

async function insertPayment(tx: Transaction, userId: string, payment: Payment): Promise<void> {
  const { id, happenedAt, personId, direction, accountId, amount, allocations } = payment;
  await tx.query(
    `INSERT INTO settlements (user_id, id, happened_at, person_id, direction, account_id, amount)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [userId, id, happenedAt, personId, direction, accountId, amount],
  );
  await insertAllocations(tx, userId, id, allocations);
}

async function insertAllocations(
  tx: Transaction,
  userId: string,
  paymentId: string,
  allocations: PaymentAllocation[],
): Promise<void> {
  for (const [position, allocation] of allocations.entries()) {
    const isBill = allocation.kind === 'bill';
    await tx.query(
      `INSERT INTO settlement_allocations
         (user_id, settlement_id, position, bill_id, credit_settlement_id, amount)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        userId,
        paymentId,
        position,
        isBill ? allocation.id : null,
        isBill ? null : allocation.id,
        allocation.amount,
      ],
    );
  }
}

async function insertSetOff(tx: Transaction, userId: string, setOff: SetOff): Promise<void> {
  const { id, happenedAt, personId, theyOweMe, iOweThem } = setOff;
  await tx.query(
    'INSERT INTO offsets (user_id, id, happened_at, person_id) VALUES ($1, $2, $3, $4)',
    [userId, id, happenedAt, personId],
  );
  const parts = [
    ...theyOweMe.map((part) => ({ ...part, side: 'they_owe_me' })),
    ...iOweThem.map((part) => ({ ...part, side: 'i_owe_them' })),
  ];
  for (const { billId, amount, side } of parts) {
    await tx.query(
      `INSERT INTO offset_bills (user_id, offset_id, bill_id, side, amount)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, id, billId, side, amount],
    );
  }
}
