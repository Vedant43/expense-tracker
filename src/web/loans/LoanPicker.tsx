import { useQueryClient } from '@tanstack/react-query';
import type { Loan } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';
import { ChoiceChips } from '../components/ChoiceChips.tsx';
import { NameButton } from '../components/NameButton.tsx';
import { newLoan } from './newLoan.ts';

const NO_LOAN = { id: '', name: 'None' };

interface LoanPickerProps {
  loans: Loan[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  invalid: boolean;
}

/** Links an installment to its loan. Archived loans appear only when chosen. */
export function LoanPicker({ loans, selectedId, onSelect, invalid }: LoanPickerProps) {
  const queryClient = useQueryClient();
  const choices = loans.filter(({ id, archived }) => !archived || id === selectedId);

  async function addLoan(name: string) {
    const loan = newLoan(name);
    await callApi('PUT', '/loans', loan);
    await queryClient.invalidateQueries();
    onSelect(loan.id);
  }

  return (
    <>
      <ChoiceChips
        label="Which loan?"
        className="titled-chips"
        choices={[NO_LOAN, ...choices]}
        selectedId={selectedId ?? NO_LOAN.id}
        onSelect={(id) => onSelect(id || null)}
        invalid={invalid}
      />
      <NameButton label="New loan" save={addLoan} />
    </>
  );
}
