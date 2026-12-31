import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apportion, ME, sum } from '../../money/index.ts';
import type { ExpenseEntry, Lists, OverpaymentChoice, Refund } from '../../shared/api.ts';
import { ApiError, callApi } from '../api/client.ts';
import { ChoiceChips } from '../components/ChoiceChips.tsx';
import { AccountPicker } from '../entries/AccountPicker.tsx';
import { AmountField } from '../entries/AmountField.tsx';
import { DateTimeField } from '../entries/DateTimeField.tsx';
import { describeEntry } from '../entries/describeEntry.ts';
import { parseAmount } from '../entries/draft.ts';
import { EntryFormLayout } from '../entries/EntryFormLayout.tsx';
import { toTotal } from '../entries/splitDraft.ts';
import { formatMonth, formatRupees } from '../format.ts';
import { useGoBack } from '../layout/useGoBack.ts';
import { localNow } from '../localTime.ts';
import { OverpaidSheet } from '../people/OverpaidSheet.tsx';
import { getPersonName } from '../people/personName.ts';
import { newId } from '../newId.ts';
import { getRemainingShares } from './remainingShares.ts';
import { ShareReductions } from './ShareReductions.tsx';

interface RefundFormProps {
  expense: ExpenseEntry;
  /** Earlier refunds of the same expense. */
  refunds: Refund[];
  lists: Lists;
}

export function RefundForm({ expense, refunds, lists }: RefundFormProps) {
  const [id] = useState(newId);
  const [amount, setAmount] = useState('');
  const [happenedAt, setHappenedAt] = useState(localNow);
  const [receivedBy, setReceivedBy] = useState(ME);
  const [accountId, setAccountId] = useState(
    expense.accountId ?? lists.accounts.find(({ isDefault }) => isDefault)?.id ?? '',
  );
  /** Set once the shares are changed by hand. Until then, they go down in proportion. */
  const [chosenReductions, setChosenReductions] = useState<number[]>();

  const shares = getRemainingShares(expense, refunds);
  const remaining = sum(shares.map((share) => share.amount));
  const reductions =
    chosenReductions ??
    apportion(
      Math.min(toTotal(amount), remaining),
      shares.map((share) => share.amount),
    );

  const goBack = useGoBack();
  const queryClient = useQueryClient();
  const saving = useMutation({
    mutationFn: (choices: OverpaymentChoice[]) =>
      callApi('PUT', '/refunds', {
        id,
        billId: expense.id,
        happenedAt,
        amount: parseAmount(amount),
        receivedBy,
        accountId: receivedBy === ME ? accountId : null,
        shareReductions: shares.map(({ person }, index) => ({
          person,
          amount: reductions[index] ?? 0,
        })),
        choices,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      goBack();
    },
  });
  const apiError = saving.error instanceof ApiError ? saving.error : undefined;

  function changeAmount(newAmount: string) {
    setAmount(newAmount);
    setChosenReductions(undefined);
    saving.reset();
  }

  return (
    <>
      <p className="amount-note">
        {describeEntry(expense, lists).title}, {formatRupees(expense.amount)}
        {remaining < expense.amount && `, ${formatRupees(remaining)} not refunded yet`}
      </p>
      <EntryFormLayout
        form={{
          save: () => saving.mutate([]),
          isSaving: saving.isPending,
          problem: saving.error?.message,
        }}
        amount={amount}
      >
        <AmountField
          value={amount}
          onChange={changeAmount}
          invalid={apiError?.field === 'amount'}
        />
        {remaining > 0 && (
          <button
            type="button"
            className="text-button"
            onClick={() => changeAmount(String(remaining))}
          >
            All {formatRupees(remaining)}
          </button>
        )}
        {expense.split && (
          <ChoiceChips
            label="Who got the money back?"
            className="titled-chips"
            choices={shares.map(({ person }) => ({
              id: person,
              name: getPersonName(lists.people, person),
            }))}
            selectedId={receivedBy}
            onSelect={setReceivedBy}
          />
        )}
        <p className="sentence">
          {receivedBy === ME && (
            <>
              Into{' '}
              <AccountPicker
                label="Into"
                accounts={lists.accounts}
                selectedId={accountId}
                onSelect={setAccountId}
                invalid={apiError?.field === 'accountId'}
              />{' '}
            </>
          )}
          on{' '}
          <DateTimeField
            value={happenedAt}
            onChange={setHappenedAt}
            invalid={apiError?.field === 'happenedAt'}
          />
        </p>
        {expense.split && (
          <ShareReductions
            shares={shares}
            reductions={reductions}
            onChange={setChosenReductions}
            people={lists.people}
          />
        )}
        <p className="muted">
          This lowers your spending in {formatMonth(expense.happenedAt.slice(0, 7))}. It is not
          Money In.
        </p>
      </EntryFormLayout>
      {apiError?.overpayments && (
        <OverpaidSheet
          questions={apiError.overpayments}
          lists={lists}
          onChoose={(choices) => saving.mutate(choices)}
          onClose={() => saving.reset()}
        />
      )}
    </>
  );
}
