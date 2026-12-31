import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { sum } from '../../money/index.ts';
import type { Lists, PersonDetails, Settlement } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';
import { Sheet } from '../components/Sheet.tsx';
import { formatNumber, formatRupees, formatShortDay } from '../format.ts';

interface SettledProps {
  person: PersonDetails;
  lists: Lists;
}

/** Everything that closed a debt. A mistake is deleted and recorded again. */
export function Settled({ person, lists }: SettledProps) {
  const [chosen, setChosen] = useState<Settlement>();
  if (person.settlements.length === 0) return null;

  return (
    <section className="settled">
      <h2>Settled</h2>
      <table className="owed-table">
        <thead className="visually-hidden">
          <tr>
            <th scope="col">What</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          {person.settlements.map((settlement) => {
            const { title, detail, amount } = describeSettlement(settlement, person.name, lists);
            return (
              <tr key={settlement.id}>
                <th scope="row">
                  <button className="person-link" onClick={() => setChosen(settlement)}>
                    {title}
                    <span className="entry-detail">{detail}</span>
                  </button>
                </th>
                <td>{formatNumber(amount)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {chosen && (
        <DeleteSettlement
          settlement={chosen}
          description={describeSettlement(chosen, person.name, lists)}
          onClose={() => setChosen(undefined)}
        />
      )}
    </section>
  );
}

interface SettlementDescription {
  title: string;
  detail: string;
  amount: number;
}

function describeSettlement(
  settlement: Settlement,
  name: string,
  { accounts }: Lists,
): SettlementDescription {
  const date = formatShortDay(settlement.happenedAt.slice(0, 10));
  switch (settlement.type) {
    case 'payment': {
      const { direction, accountId, amount } = settlement;
      const account = accounts.find(({ id }) => id === accountId)?.name ?? 'Unknown';
      return direction === 'received'
        ? { title: `${name} paid me`, detail: `${date} · into ${account}`, amount }
        : { title: `I paid ${name}`, detail: `${date} · from ${account}`, amount };
    }
    case 'set_off':
      return {
        title: 'Set off',
        detail: `${date} · no money moved`,
        amount: sum(settlement.theyOweMe.map((part) => part.amount)),
      };
    case 'forgiveness':
      return { title: 'Forgiven', detail: date, amount: settlement.amount };
  }
}

interface DeleteSettlementProps {
  settlement: Settlement;
  description: SettlementDescription;
  onClose: () => void;
}

function DeleteSettlement({ settlement, description, onClose }: DeleteSettlementProps) {
  const queryClient = useQueryClient();
  const deleting = useMutation({
    mutationFn: () => callApi('DELETE', `/settlements/${settlement.type}/${settlement.id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      onClose();
    },
  });

  return (
    <Sheet title={`${description.title}, ${formatRupees(description.amount)}`} onClose={onClose}>
      <p>{description.detail}. Deleting this opens the debt again.</p>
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
        Delete this record
      </button>
    </Sheet>
  );
}
