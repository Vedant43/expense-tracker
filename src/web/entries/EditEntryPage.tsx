import { Link } from 'react-router';
import { RefundList } from '../refunds/RefundList.tsx';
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
          {entry.type === 'expense' && <RefundList billId={entry.id} />}
          <div className="entry-actions">
            <Link className="button button-quiet" to={`/entries/${entry.type}/${entry.id}/repeat`}>
              Repeat
            </Link>
            {entry.type === 'expense' && (
              <Link className="button button-quiet" to={`/entries/expense/${entry.id}/refund`}>
                Refund
              </Link>
            )}
            <DeleteEntry entry={entry} />
          </div>
        </>
      )}
    </SavedEntryPage>
  );
}
