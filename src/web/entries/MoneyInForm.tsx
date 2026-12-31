import type { Lists, MoneyInEntry } from '../../shared/api.ts';
import { MoreDetails } from '../components/MoreDetails.tsx';
import { SentenceText } from '../components/SentenceText.tsx';
import { AccountPicker } from './AccountPicker.tsx';
import { AmountField } from './AmountField.tsx';
import { DateTimeField } from './DateTimeField.tsx';
import type { Draft } from './draft.ts';
import { EntryFormLayout } from './EntryFormLayout.tsx';
import { NotesField } from './NotesField.tsx';
import { SubcategoryPicker } from './SubcategoryPicker.tsx';
import { useEntryForm } from './useEntryForm.ts';

interface MoneyInFormProps {
  lists: Lists;
  initialDraft: Draft<MoneyInEntry>;
}

export function MoneyInForm({ lists, initialDraft }: MoneyInFormProps) {
  const { draft, change, save, isSaving, problem, isInvalid } = useEntryForm(initialDraft);

  return (
    <EntryFormLayout onSave={save} amount={draft.amount} isSaving={isSaving} problem={problem}>
      <AmountField
        value={draft.amount}
        onChange={(amount) => change({ amount })}
        invalid={isInvalid('amount')}
      />
      <SubcategoryPicker
        kind="money_in"
        categories={lists.categories}
        selectedId={draft.subcategoryId}
        onSelect={(subcategoryId) => change({ subcategoryId })}
        invalid={isInvalid('subcategoryId')}
      />
      <p className="sentence">
        Received in{' '}
        <AccountPicker
          label="Received in"
          accounts={lists.accounts}
          selectedId={draft.accountId}
          onSelect={(accountId) => change({ accountId })}
          invalid={isInvalid('accountId')}
        />{' '}
        from{' '}
        <SentenceText
          label="Received from"
          value={draft.receivedFrom}
          onChange={(receivedFrom) => change({ receivedFrom })}
          maxLength={200}
          suggestions={lists.suggestions.senders}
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
      <MoreDetails summary="Notes" startsOpen={initialDraft.notes !== ''}>
        <NotesField value={draft.notes} onChange={(notes) => change({ notes })} />
      </MoreDetails>
    </EntryFormLayout>
  );
}
