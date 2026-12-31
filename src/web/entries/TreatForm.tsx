import type { Lists, TreatEntry } from '../../shared/api.ts';
import { SentenceSelect } from '../components/SentenceSelect.tsx';
import { MoreDetails } from '../components/MoreDetails.tsx';
import { SentenceText } from '../components/SentenceText.tsx';
import { AmountField } from './AmountField.tsx';
import { DateTimeField } from './DateTimeField.tsx';
import type { AnyDraft, Draft } from './draft.ts';
import { EntryFormLayout } from './EntryFormLayout.tsx';
import { NotesField } from './NotesField.tsx';
import { PayModeChips, type PayChoice } from './PayModeChips.tsx';
import { SubcategoryPicker } from './SubcategoryPicker.tsx';
import { toExpenseDraft } from './switchDraft.ts';
import { useEntryForm } from './useEntryForm.ts';

interface TreatFormProps {
  lists: Lists;
  initialDraft: Draft<TreatEntry>;
  /** Given while the treat can still become an expense. */
  onSwitch?: (draft: AnyDraft) => void;
}

/** Somebody paid for me and wants nothing back, so there is no account to choose. */
export function TreatForm({ lists, initialDraft, onSwitch }: TreatFormProps) {
  const { draft, change, save, isSaving, problem, isInvalid } = useEntryForm(initialDraft);
  const people = lists.people.filter(({ id, archived }) => !archived || id === draft.giverId);

  function choosePayMode(choice: PayChoice) {
    if (choice !== 'theirs') onSwitch?.(toExpenseDraft(draft, choice, lists));
  }

  return (
    <EntryFormLayout onSave={save} amount="" isSaving={isSaving} problem={problem}>
      <p className="amount-note">What it was worth, if you know</p>
      <AmountField
        value={draft.amount}
        onChange={(amount) => change({ amount })}
        invalid={isInvalid('amount')}
      />
      <SubcategoryPicker
        kind="expense"
        categories={lists.categories}
        selectedId={draft.subcategoryId}
        onSelect={(subcategoryId) => change({ subcategoryId })}
        invalid={isInvalid('subcategoryId')}
      />
      <p className="sentence">
        Treated by{' '}
        <SentenceSelect
          label="Treated by"
          choices={people}
          selectedId={draft.giverId}
          onSelect={(giverId) => change({ giverId })}
          invalid={isInvalid('giverId')}
        />{' '}
        at{' '}
        <SentenceText
          label="Place"
          value={draft.place}
          onChange={(place) => change({ place })}
          maxLength={200}
          suggestions={lists.suggestions.places}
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
      {onSwitch && <PayModeChips selected="theirs" onSelect={choosePayMode} offerTheirTreat />}
      <MoreDetails summary="Notes" startsOpen={initialDraft.notes !== ''}>
        <NotesField value={draft.notes} onChange={(notes) => change({ notes })} />
      </MoreDetails>
    </EntryFormLayout>
  );
}
