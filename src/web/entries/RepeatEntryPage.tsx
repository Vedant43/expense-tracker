import { toRepeatDraft } from './draft.ts';
import { EntryForm } from './EntryForm.tsx';
import { SavedEntryPage } from './SavedEntryPage.tsx';

/** A new entry that starts as a copy of an earlier one, dated now. */
export function RepeatEntryPage() {
  return (
    <SavedEntryPage title="Repeat entry">
      {(entry, lists) => <EntryForm lists={lists} initialDraft={toRepeatDraft(entry)} />}
    </SavedEntryPage>
  );
}
