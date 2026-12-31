import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { Loan, LoanProgress } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { formatNumber, formatRupees } from '../format.ts';
import { LoanSheet } from './LoanSheet.tsx';
import { newLoan } from './newLoan.ts';

export function LoansPage() {
  const loans = useQuery({
    queryKey: ['loans'],
    queryFn: () => callApi<LoanProgress[]>('GET', '/loans'),
  });
  const [chosen, setChosen] = useState<{ loan: Loan; isNew: boolean }>();

  return (
    <>
      <PageHeader title="Loans">
        <button className="text-button" onClick={() => setChosen({ loan: newLoan(), isNew: true })}>
          Add a loan
        </button>
      </PageHeader>
      {loans.data ? (
        <LoanTable loans={loans.data} onChoose={(loan) => setChosen({ loan, isNew: false })} />
      ) : (
        <QueryStatus error={loans.error} onRetry={() => void loans.refetch()} />
      )}
      {chosen && <LoanSheet {...chosen} onClose={() => setChosen(undefined)} />}
    </>
  );
}

interface LoanTableProps {
  loans: LoanProgress[];
  onChoose: (loan: LoanProgress) => void;
}

function LoanTable({ loans, onChoose }: LoanTableProps) {
  if (loans.length === 0) {
    return <p className="muted">Add a loan here, then choose it when you record its EMI.</p>;
  }
  return (
    <>
      <table className="owed-table">
        <thead>
          <tr>
            <th scope="col">Loan</th>
            <th scope="col">Spent</th>
          </tr>
        </thead>
        <tbody>
          {loans.map((loan) => (
            <tr key={loan.id}>
              <th scope="row">
                <button className="person-link" onClick={() => onChoose(loan)}>
                  {loan.name}
                  <span className="entry-detail">{describeProgress(loan)}</span>
                </button>
              </th>
              <td>{formatNumber(loan.spentSoFar)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">Only the installments recorded here count as spending.</p>
    </>
  );
}

function describeProgress(loan: LoanProgress): string {
  const { installmentsPaid, totalInstallments, referenceValue, archived } = loan;
  const progress =
    totalInstallments === null
      ? `${installmentsPaid} paid`
      : `${installmentsPaid} of ${totalInstallments} paid`;
  const price = referenceValue === null ? '' : `price ${formatRupees(referenceValue)}`;
  return [progress, price, archived ? 'archived' : ''].filter(Boolean).join(' · ');
}
