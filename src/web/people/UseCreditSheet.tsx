import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { Lists, OpenItem, PaymentAllocation, PersonDetails } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';
import { ChoiceChips } from '../components/ChoiceChips.tsx';
import { Sheet } from '../components/Sheet.tsx';
import { formatRupees, formatShortDay } from '../format.ts';
import { getItemTitle } from './itemTitle.ts';

interface UseCreditSheetProps {
  person: PersonDetails;
  /** Credit, and the bills in the opposite direction. Neither list is empty. */
  credits: OpenItem[];
  bills: OpenItem[];
  lists: Lists;
  onClose: () => void;
}

/** Puts money left over from an earlier payment towards a bill. */
export function UseCreditSheet({ person, credits, bills, lists, onClose }: UseCreditSheetProps) {
  const [creditId, setCreditId] = useState(credits[0]!.id);
  const credit = credits.find(({ id }) => id === creditId) ?? credits[0]!;
  const payableBills = bills.filter((bill) => bill.outstanding > 0 !== credit.outstanding > 0);
  const [billId, setBillId] = useState('');
  const bill = payableBills.find(({ id }) => id === billId) ?? payableBills[0]!;
  const amount = Math.min(Math.abs(credit.outstanding), Math.abs(bill.outstanding));

  const queryClient = useQueryClient();
  const saving = useMutation({
    mutationFn: () =>
      callApi('PUT', `/settlements/payment/${credit.id}/allocations`, {
        allocations: addToBill(getAllocations(person, credit.id), bill.id, amount),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      onClose();
    },
  });

  return (
    <Sheet title="Use credit" onClose={onClose}>
      {credits.length > 1 && (
        <ChoiceChips
          label="Which credit?"
          choices={credits.map(({ id, happenedAt, outstanding }) => ({
            id,
            name: `${formatRupees(Math.abs(outstanding))} from ${formatShortDay(happenedAt.slice(0, 10))}`,
          }))}
          selectedId={credit.id}
          onSelect={setCreditId}
        />
      )}
      <ChoiceChips
        label="For which bill?"
        choices={payableBills.map((item) => ({
          id: item.id,
          name: `${getItemTitle(item, lists)}, ${formatRupees(Math.abs(item.outstanding))}`,
        }))}
        selectedId={bill.id}
        onSelect={setBillId}
      />
      {saving.isError && (
        <p className="problem" role="alert">
          {saving.error.message}
        </p>
      )}
      <button className="button" onClick={() => saving.mutate()} disabled={saving.isPending}>
        Use {formatRupees(amount)}
      </button>
    </Sheet>
  );
}

function getAllocations(person: PersonDetails, paymentId: string): PaymentAllocation[] {
  const payment = person.settlements.find(({ id }) => id === paymentId);
  return payment?.type === 'payment' ? payment.allocations : [];
}

/** The whole list is sent, so sending it twice cannot use the credit twice. */
function addToBill(
  allocations: PaymentAllocation[],
  billId: string,
  amount: number,
): PaymentAllocation[] {
  const already = allocations.find(({ kind, id }) => kind === 'bill' && id === billId);
  const others = allocations.filter((allocation) => allocation !== already);
  return [...others, { kind: 'bill', id: billId, amount: amount + (already?.amount ?? 0) }];
}
