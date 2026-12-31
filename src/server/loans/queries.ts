import type { Loan } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';

export function findLoans(tx: Transaction): Promise<Loan[]> {
  return tx.query<Loan>(
    `SELECT id, name, archived,
            reference_value AS "referenceValue",
            total_installments AS "totalInstallments",
            installments_paid_before AS "installmentsPaidBefore"
       FROM loans
      ORDER BY lower(name), id`,
  );
}
