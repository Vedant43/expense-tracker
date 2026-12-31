import type { Loan } from '../../shared/api.ts';

export const newLoan = (name = ''): Loan => ({
  id: crypto.randomUUID(),
  name,
  referenceValue: null,
  totalInstallments: null,
  installmentsPaidBefore: 0,
  archived: false,
});
