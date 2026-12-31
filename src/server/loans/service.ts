import { loanProgress } from '../../money/index.ts';
import type { Loan, LoanProgress } from '../../shared/api.ts';
import {
  isStillInUseError,
  runAsUser,
  type Database,
  type Transaction,
} from '../database/connection.ts';
import { RequestError } from '../errors.ts';
import { loadLedger } from '../overview/ledger.ts';
import { findLoans } from './queries.ts';

export async function getLoansWithProgress(tx: Transaction): Promise<LoanProgress[]> {
  const loans = await findLoans(tx);
  const { ledger } = await loadLedger(tx);
  return loans.map((loan) => {
    const { installmentsPaid, spentSoFar } = loanProgress(ledger, loan.id);
    return { ...loan, installmentsPaid, spentSoFar };
  });
}

/** Adds a loan, or changes it. Sending the same save again changes nothing. */
export async function saveLoan(database: Database, userId: string, loan: Loan): Promise<void> {
  const { id, name, referenceValue, totalInstallments, installmentsPaidBefore, archived } = loan;
  await runAsUser(database, userId, async (tx) => {
    const [namesake] = await tx.query(
      'SELECT 1 FROM loans WHERE lower(name) = lower($1) AND id <> $2',
      [name, id],
    );
    if (namesake) {
      const message = `You already have a loan called ${name}.`;
      throw new RequestError(409, 'NAME_TAKEN', message, 'name');
    }
    await tx.query(
      `INSERT INTO loans (user_id, id, name, reference_value, total_installments,
                          installments_paid_before, archived)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE
         SET name = excluded.name, reference_value = excluded.reference_value,
             total_installments = excluded.total_installments,
             installments_paid_before = excluded.installments_paid_before,
             archived = excluded.archived`,
      [userId, id, name, referenceValue, totalInstallments, installmentsPaidBefore, archived],
    );
  });
}

/** The database itself refuses to delete a loan that has installments. */
export async function deleteLoan(database: Database, userId: string, id: string): Promise<void> {
  try {
    await runAsUser(database, userId, (tx) => tx.query('DELETE FROM loans WHERE id = $1', [id]));
  } catch (error) {
    if (!isStillInUseError(error)) throw error;
    const message = 'This loan has saved installments. Archive it instead.';
    throw new RequestError(409, 'IN_USE', message);
  }
}
