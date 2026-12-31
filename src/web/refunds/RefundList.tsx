import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { Refund } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';
import { Sheet } from '../components/Sheet.tsx';
import { formatNumber, formatRupees, formatShortDay } from '../format.ts';
import { useRefunds } from './useRefunds.ts';

/** The refunds of a saved expense. A mistake is deleted and recorded again. */
export function RefundList({ billId }: { billId: string }) {
  const refunds = useRefunds(billId);
  const [chosen, setChosen] = useState<Refund>();
  if (refunds.isError) return <p className="problem">{refunds.error.message}</p>;
  if (!refunds.data?.length) return null;

  return (
    <section className="settled">
      <h2>Refunds</h2>
      <table className="owed-table">
        <tbody>
          {refunds.data.map((refund) => (
            <tr key={refund.id}>
              <th scope="row">
                <button className="person-link" onClick={() => setChosen(refund)}>
                  {formatShortDay(refund.happenedAt.slice(0, 10))}
                </button>
              </th>
              <td>{formatNumber(refund.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">The amounts above are from before these refunds.</p>
      {chosen && <DeleteRefund refund={chosen} onClose={() => setChosen(undefined)} />}
    </section>
  );
}

function DeleteRefund({ refund, onClose }: { refund: Refund; onClose: () => void }) {
  const queryClient = useQueryClient();
  const deleting = useMutation({
    mutationFn: () => callApi('DELETE', `/refunds/${refund.id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      onClose();
    },
  });

  return (
    <Sheet title={`Refund of ${formatRupees(refund.amount)}`} onClose={onClose}>
      <p>Deleting this puts the expense back to what it cost before.</p>
      {deleting.isError && (
        <p className="problem" role="alert">
          {deleting.error.message}
        </p>
      )}
      <button
        className="button button-danger"
        onClick={() => deleting.mutate()}
        disabled={deleting.isPending}
      >
        Delete refund
      </button>
    </Sheet>
  );
}
