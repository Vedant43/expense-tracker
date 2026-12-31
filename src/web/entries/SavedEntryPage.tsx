import type { ReactNode } from 'react';
import { useParams } from 'react-router';
import type { Entry, Lists } from '../../shared/api.ts';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { useLists } from '../lists/useLists.ts';
import { EntryPageLayout } from './EntryPageLayout.tsx';
import { useEntry } from './useEntry.ts';

interface SavedEntryPageProps {
  title: string;
  children: (entry: Entry, lists: Lists) => ReactNode;
}

/** Loads the entry in the address before showing what is inside. */
export function SavedEntryPage({ title, children }: SavedEntryPageProps) {
  const { type = '', id = '' } = useParams();
  const entry = useEntry(type, id);
  const lists = useLists();

  function retry() {
    void entry.refetch();
    void lists.refetch();
  }

  return (
    <EntryPageLayout title={title}>
      {entry.data && lists.data ? (
        children(entry.data, lists.data)
      ) : (
        <QueryStatus error={entry.error ?? lists.error} onRetry={retry} />
      )}
    </EntryPageLayout>
  );
}
