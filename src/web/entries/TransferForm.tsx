import type { Lists, TransferEntry } from '../../shared/api.ts';
import { SentenceText } from '../components/SentenceText.tsx';
import { AccountPicker } from './AccountPicker.tsx';
import { AmountField } from './AmountField.tsx';
import { DateTimeField } from './DateTimeField.tsx';
import type { Draft } from './draft.ts';
import { EntryFormLayout } from './EntryFormLayout.tsx';
import { useEntryForm } from './useEntryForm.ts';

interface TransferFormProps {
  lists: Lists;
  initialDraft: Draft<TransferEntry>;
}

export function TransferForm({ lists, initialDraft }: TransferFormProps) {
  const form = useEntryForm(initialDraft);
  const { draft, change, isInvalid } = form;

  function chooseSource(accountId: string) {
    const toAccountId = draft.toAccountId === accountId ? '' : draft.toAccountId;
    change({ accountId, toAccountId });
  }

  return (
    <EntryFormLayout form={form} amount={draft.amount}>
      <AmountField
        value={draft.amount}
        onChange={(amount) => change({ amount })}
        invalid={isInvalid('amount')}
      />
      <p className="sentence">
        Moved from{' '}
        <AccountPicker
          label="From"
          accounts={lists.accounts}
          selectedId={draft.accountId}
          onSelect={chooseSource}
          invalid={isInvalid('accountId')}
        />{' '}
        to{' '}
        <AccountPicker
          label="To"
          accounts={lists.accounts.filter(({ id }) => id !== draft.accountId)}
          selectedId={draft.toAccountId}
          onSelect={(toAccountId) => change({ toAccountId })}
          invalid={isInvalid('toAccountId')}
        />
        <br />
        on{' '}
        <DateTimeField
          value={draft.happenedAt}
          onChange={(happenedAt) => change({ happenedAt })}
          invalid={isInvalid('happenedAt')}
        />
        <br />
        for{' '}
        <SentenceText
          label="Description"
          value={draft.description}
          onChange={(description) => change({ description })}
          maxLength={200}
          suggestions={lists.suggestions.descriptions}
        />
      </p>
      <p className="muted">This does not change your spending or Money In.</p>
    </EntryFormLayout>
  );
}
