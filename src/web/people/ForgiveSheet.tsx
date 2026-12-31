import { useState } from 'react';
import type { Lists, OpenItem, PersonDetails } from '../../shared/api.ts';
import { ChoiceChips } from '../components/ChoiceChips.tsx';
import { Sheet } from '../components/Sheet.tsx';
import { formatMonth, formatRupees } from '../format.ts';
import { localNow } from '../localTime.ts';
import { newId } from '../newId.ts';
import { getItemTitle } from './itemTitle.ts';
import { useSettle } from './useSettle.ts';

interface ForgiveSheetProps {
  person: PersonDetails;
  bills: OpenItem[];
  lists: Lists;
  onClose: () => void;
}

export function ForgiveSheet({ person, bills, lists, onClose }: ForgiveSheetProps) {
  const [id] = useState(newId);
  const [billId, setBillId] = useState(bills.length === 1 ? bills[0]!.id : '');
  const settling = useSettle(onClose);
  const bill = bills.find((item) => item.id === billId);

  function forgive({ id: chosenId, outstanding }: OpenItem) {
    settling.mutate({
      type: 'forgiveness',
      id,
      happenedAt: localNow(),
      personId: person.id,
      billId: chosenId,
      amount: outstanding,
    });
  }

  return (
    <Sheet title="Forgive a debt" onClose={onClose}>
      <ChoiceChips
        label="Which bill?"
        choices={bills.map((item) => ({
          id: item.id,
          name: `${getItemTitle(item, lists)}, ${formatRupees(item.outstanding)}`,
        }))}
        selectedId={billId}
        onSelect={setBillId}
      />
      {bill && (
        <>
          <p>
            {person.name} will no longer owe you this {formatRupees(bill.outstanding)}. It becomes
            your own spending in {formatMonth(bill.happenedAt.slice(0, 7))}.
          </p>
          {settling.isError && (
            <p className="problem" role="alert">
              {settling.error.message}
            </p>
          )}
          <button className="button" onClick={() => forgive(bill)} disabled={settling.isPending}>
            Forgive {formatRupees(bill.outstanding)}
          </button>
        </>
      )}
    </Sheet>
  );
}
