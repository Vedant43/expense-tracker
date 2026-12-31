import { Link } from 'react-router';
import { DeleteEntry } from './DeleteEntry.tsx';
import { toDraft } from './draft.ts';
import { EntryForm } from './EntryForm.tsx';
import { SavedEntryPage } from './SavedEntryPage.tsx';

export function EditEntryPage() {
  return (
    <SavedEntryPage title="Edit entry">
      {(entry, lists) => (
        <>
          <EntryForm lists={lists} initialDraft={toDraft(entry)} />
          <div className="entry-actions">
            <Link className="button button-quiet" to={`/entries/${entry.type}/${entry.id}/repeat`}>
              Repeat
            </Link>
            <DeleteEntry entry={entry} />
          </div>
        </>
      )}
    </SavedEntryPage>
  );
}
