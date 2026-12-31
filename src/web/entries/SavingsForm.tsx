import type { Lists, SavingsEntry } from '../../shared/api.ts';
import { ChoiceChips, type Choice } from '../components/ChoiceChips.tsx';
import { SentenceText } from '../components/SentenceText.tsx';
import { AccountPicker } from './AccountPicker.tsx';
import { AmountField } from './AmountField.tsx';
import { DateTimeField } from './DateTimeField.tsx';
import type { Draft } from './draft.ts';
import { EntryFormLayout } from './EntryFormLayout.tsx';
import { SavingsSummary } from './SavingsSummary.tsx';
import { SubcategoryPicker } from './SubcategoryPicker.tsx';
import { useEntryForm } from './useEntryForm.ts';

interface SavingsFormProps {
  lists: Lists;
  initialDraft: Draft<SavingsEntry>;
}

const DIRECTIONS: Choice<SavingsEntry['direction']>[] = [
  { id: 'add', name: 'Add' },
  { id: 'withdraw', name: 'Withdraw' },
];

const HOW: Record<SavingsEntry['direction'], Choice<SavingsEntry['how']>[]> = {
  add: [
    { id: 'in_place', name: 'Stays in the same account' },
    { id: 'across', name: 'To another of my accounts' },
    { id: 'external', name: 'Out to a fund or deposit' },
  ],
  withdraw: [
    { id: 'in_place', name: 'Was in the same account' },
    { id: 'across', name: 'From another of my accounts' },
    { id: 'external', name: 'Back from a fund or deposit' },
  ],
};

export function SavingsForm({ lists, initialDraft }: SavingsFormProps) {
  const { draft, change, save, isSaving, problem, isInvalid } = useEntryForm(initialDraft);
  const isAcross = draft.how === 'across';

  function chooseHow(how: SavingsEntry['how']) {
    change({ how, toAccountId: how === 'across' ? '' : null });
  }

  function chooseAccount(accountId: string) {
    const toAccountId = draft.toAccountId === accountId ? '' : draft.toAccountId;
    change({ accountId, toAccountId });
  }

  return (
    <EntryFormLayout
      onSave={save}
      amount={draft.amount}
      isSaving={isSaving}
      problem={problem}
      summary={<SavingsSummary draft={draft} accounts={lists.accounts} />}
    >
      <ChoiceChips
        label="Add or withdraw"
        choices={DIRECTIONS}
        selectedId={draft.direction}
        onSelect={(direction) => change({ direction })}
      />
      <AmountField
        value={draft.amount}
        onChange={(amount) => change({ amount })}
        invalid={isInvalid('amount')}
      />
      <SubcategoryPicker
        kind="savings"
        categories={lists.categories}
        selectedId={draft.subcategoryId}
        onSelect={(subcategoryId) => change({ subcategoryId })}
        invalid={isInvalid('subcategoryId')}
      />
      <ChoiceChips
        label="Where is the money?"
        className="titled-chips"
        choices={HOW[draft.direction]}
        selectedId={draft.how}
        onSelect={chooseHow}
      />
      <p className="sentence">
        {isAcross ? 'From' : 'Account'}{' '}
        <AccountPicker
          label={isAcross ? 'From' : 'Account'}
          accounts={lists.accounts}
          selectedId={draft.accountId}
          onSelect={chooseAccount}
          invalid={isInvalid('accountId')}
        />
        {isAcross && (
          <>
            {' '}
            to{' '}
            <AccountPicker
              label="To"
              accounts={lists.accounts.filter(({ id }) => id !== draft.accountId)}
              selectedId={draft.toAccountId ?? ''}
              onSelect={(toAccountId) => change({ toAccountId })}
              invalid={isInvalid('toAccountId')}
            />
          </>
        )}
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
    </EntryFormLayout>
  );
}
