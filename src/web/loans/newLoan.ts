import type { Loan } from '../../shared/api.ts';
import { newId } from '../newId.ts';

export const newLoan = (name = ''): Loan => ({
  id: newId(),
  name,
  referenceValue: null,
  totalInstallments: null,
  installmentsPaidBefore: 0,
  archived: false,
});
