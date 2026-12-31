import { useParams } from 'react-router';
import type { PersonDetails } from '../../shared/api.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { formatRupees } from '../format.ts';
import { useLists } from '../lists/useLists.ts';
import { CloseDebts } from './CloseDebts.tsx';
import { NamePerson } from './NamePerson.tsx';
import { OpenItems } from './OpenItems.tsx';
import { PersonActions } from './PersonActions.tsx';
import { Settled } from './Settled.tsx';
import { usePerson } from './usePeople.ts';

export function PersonPage() {
  const { id = '' } = useParams();
  const person = usePerson(id);
  const lists = useLists();

  function retry() {
    void person.refetch();
    void lists.refetch();
  }

  if (!person.data || !lists.data) {
    return <QueryStatus error={person.error ?? lists.error} onRetry={retry} />;
  }
  return (
    <>
      <PageHeader title={person.data.name}>
        <NamePerson key={id} label="Edit name" person={person.data} />
      </PageHeader>
      <p className="overall">{describeBalance(person.data)}</p>
      {person.data.openItems.length > 0 && (
        <>
          <OpenItems items={person.data.openItems} lists={lists.data} />
          <CloseDebts person={person.data} lists={lists.data} />
        </>
      )}
      <Settled person={person.data} lists={lists.data} />
      <PersonActions person={person.data} />
    </>
  );
}

function describeBalance({ name, owedToMe, iOwe }: PersonDetails): string {
  const difference = owedToMe - iOwe;
  const overall = owedToMe > 0 && iOwe > 0 ? ' overall' : '';
  if (difference > 0) return `${name} owes you ${formatRupees(difference)}${overall}.`;
  if (difference < 0) return `You owe ${name} ${formatRupees(-difference)}${overall}.`;
  return owedToMe > 0 ? 'You owe each other the same amount.' : 'You are settled.';
}
