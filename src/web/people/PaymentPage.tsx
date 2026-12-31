import { useParams } from 'react-router';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { EntryPageLayout } from '../entries/EntryPageLayout.tsx';
import { useLists } from '../lists/useLists.ts';
import { PaymentForm } from './PaymentForm.tsx';
import { usePerson } from './usePeople.ts';

export function PaymentPage() {
  const { id = '' } = useParams();
  const person = usePerson(id);
  const lists = useLists();

  function retry() {
    void person.refetch();
    void lists.refetch();
  }

  return (
    <EntryPageLayout title="Payment">
      {person.data && lists.data ? (
        <PaymentForm person={person.data} lists={lists.data} />
      ) : (
        <QueryStatus error={person.error ?? lists.error} onRetry={retry} />
      )}
    </EntryPageLayout>
  );
}
