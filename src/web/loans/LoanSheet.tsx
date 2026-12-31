import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import type { Loan } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';
import { Sheet } from '../components/Sheet.tsx';
import { NumberField } from './NumberField.tsx';

interface LoanSheetProps {
  loan: Loan;
  isNew: boolean;
  onClose: () => void;
}

/** Adds a loan, or changes one. A loan with installments is archived instead of deleted. */
export function LoanSheet({ loan, isNew, onClose }: LoanSheetProps) {
  const [name, setName] = useState(loan.name);
  const [referenceValue, setReferenceValue] = useState(loan.referenceValue);
  const [totalInstallments, setTotalInstallments] = useState(loan.totalInstallments);
  const [paidBefore, setPaidBefore] = useState<number | null>(loan.installmentsPaidBefore || null);

  const queryClient = useQueryClient();
  const saving = useMutation({
    mutationFn: (action: 'save' | 'archive' | 'delete') => {
      if (action === 'delete') return callApi('DELETE', `/loans/${loan.id}`);
      const changed: Loan = {
        id: loan.id,
        name,
        referenceValue,
        totalInstallments,
        installmentsPaidBefore: paidBefore ?? 0,
        archived: action === 'archive' ? !loan.archived : loan.archived,
      };
      return callApi('PUT', '/loans', changed);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      onClose();
    },
  });

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    saving.mutate('save');
  }

  return (
    <Sheet title={isNew ? 'New loan' : loan.name} onClose={onClose}>
      <form className="form" onSubmit={handleSubmit}>
        <label className="field">
          Name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            autoComplete="off"
          />
        </label>
        <NumberField
          label="Total installments (optional)"
          value={totalInstallments}
          onChange={setTotalInstallments}
        />
        <NumberField
          label="Already paid before using Hisaab"
          value={paidBefore}
          onChange={setPaidBefore}
        />
        <NumberField
          label="Price of the thing in rupees (optional, never counted as spending)"
          value={referenceValue}
          onChange={setReferenceValue}
        />
        {saving.isError && (
          <p className="problem" role="alert">
            {saving.error.message}
          </p>
        )}
        <button className="button" disabled={saving.isPending}>
          Save loan
        </button>
      </form>
      {!isNew && (
        <div className="entry-actions">
          <button
            className="button button-quiet"
            onClick={() => saving.mutate('archive')}
            disabled={saving.isPending}
          >
            {loan.archived ? 'Restore' : 'Archive'}
          </button>
          <button
            className="button button-quiet"
            onClick={() => saving.mutate('delete')}
            disabled={saving.isPending}
          >
            Delete loan
          </button>
        </div>
      )}
    </Sheet>
  );
}
