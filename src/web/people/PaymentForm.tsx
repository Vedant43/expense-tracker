import { useState } from 'react';
import { sum } from '../../money/index.ts';
import type { Lists, Payment, PersonDetails } from '../../shared/api.ts';
import { ApiError } from '../api/client.ts';
import { ChoiceChips } from '../components/ChoiceChips.tsx';
import { AccountPicker } from '../entries/AccountPicker.tsx';
import { AmountField } from '../entries/AmountField.tsx';
import { DateTimeField } from '../entries/DateTimeField.tsx';
import { parseAmount } from '../entries/draft.ts';
import { EntryFormLayout } from '../entries/EntryFormLayout.tsx';
import { toTotal } from '../entries/splitDraft.ts';
import { formatRupees } from '../format.ts';
import { useGoBack } from '../layout/useGoBack.ts';
import { localNow } from '../localTime.ts';
import { newId } from '../newId.ts';
import { allocateOldestFirst, getPayableItems } from './allocate.ts';
import { AllocationTable } from './AllocationTable.tsx';
import { useSettle } from './useSettle.ts';

interface PaymentFormProps {
  person: PersonDetails;
  lists: Lists;
}

export function PaymentForm({ person, lists }: PaymentFormProps) {
  const [id] = useState(newId);
  const [direction, setDirection] = useState<Payment['direction']>(
    person.owedToMe === 0 && person.iOwe > 0 ? 'paid' : 'received',
  );
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(
    lists.accounts.find(({ isDefault }) => isDefault)?.id ?? '',
  );
  const [happenedAt, setHappenedAt] = useState(localNow);
  /** Set once the amounts are changed by hand. Until then, the oldest is paid first. */
  const [chosenAmounts, setChosenAmounts] = useState<Map<string, number>>();
  const settling = useSettle(useGoBack(`/people/${person.id}`));

  const isReceived = direction === 'received';
  const items = getPayableItems(person.openItems, direction);
  const due = isReceived ? person.owedToMe : person.iOwe;
  const allocated = chosenAmounts ?? allocateOldestFirst(items, toTotal(amount));
  const credit = toTotal(amount) - sum(allocated.values());
  const invalidField = settling.error instanceof ApiError ? settling.error.field : undefined;

  function changeAmount(newAmount: string) {
    setAmount(newAmount);
    setChosenAmounts(undefined);
    settling.reset();
  }

  function chooseDirection(newDirection: Payment['direction']) {
    setDirection(newDirection);
    changeAmount('');
  }

  function save() {
    const allocations = items
      .map(({ kind, id: itemId }) => ({ kind, id: itemId, amount: allocated.get(itemId) ?? 0 }))
      .filter((allocation) => allocation.amount > 0);
    settling.mutate({
      type: 'payment',
      id,
      happenedAt,
      personId: person.id,
      direction,
      accountId,
      amount: parseAmount(amount),
      allocations,
    });
  }

  return (
    <EntryFormLayout
      onSave={save}
      amount={amount}
      isSaving={settling.isPending}
      problem={settling.error?.message}
      summary={<CreditNote credit={credit} isReceived={isReceived} name={person.name} />}
    >
      <ChoiceChips
        label="Who paid?"
        choices={[
          { id: 'received', name: `${person.name} paid me` },
          { id: 'paid', name: `I paid ${person.name}` },
        ]}
        selectedId={direction}
        onSelect={chooseDirection}
      />
      <AmountField value={amount} onChange={changeAmount} invalid={invalidField === 'amount'} />
      {due > 0 && (
        <button type="button" className="text-button" onClick={() => changeAmount(String(due))}>
          All {formatRupees(due)}
        </button>
      )}
      <p className="sentence">
        {isReceived ? 'Into' : 'From'}{' '}
        <AccountPicker
          label="Account"
          accounts={lists.accounts}
          selectedId={accountId}
          onSelect={setAccountId}
          invalid={invalidField === 'accountId'}
        />{' '}
        on{' '}
        <DateTimeField
          value={happenedAt}
          onChange={setHappenedAt}
          invalid={invalidField === 'happenedAt'}
        />
      </p>
      {items.length > 0 ? (
        <AllocationTable
          items={items}
          allocated={allocated}
          onChange={setChosenAmounts}
          lists={lists}
        />
      ) : (
        <p className="muted">
          {isReceived ? `${person.name} owes you nothing` : `You owe ${person.name} nothing`} right
          now.
        </p>
      )}
      <p className="muted">A payment never counts as spending or Money In.</p>
    </EntryFormLayout>
  );
}

interface CreditNoteProps {
  /** What the payment does not close. Negative when too much was given out by hand. */
  credit: number;
  isReceived: boolean;
  name: string;
}

function CreditNote({ credit, isReceived, name }: CreditNoteProps) {
  if (credit === 0) return null;
  const rupees = formatRupees(Math.abs(credit));
  const kept = isReceived ? `you will owe ${name} ${rupees}` : `${name} will owe you ${rupees}`;
  return (
    <div className="split-summary" aria-live="polite">
      <p>
        {credit > 0
          ? `${rupees} is not for any of these. It is kept as credit, so ${kept}.`
          : `The bills take ${rupees} more than this payment.`}
      </p>
    </div>
  );
}
