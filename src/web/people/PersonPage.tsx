import { Link, useParams } from 'react-router';
import type { Lists, PersonDetails } from '../../shared/api.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { describeEntry } from '../entries/describeEntry.ts';
import { formatRupees, formatShortDay } from '../format.ts';
import { useLists } from '../lists/useLists.ts';
import { NamePerson } from './NamePerson.tsx';
import { OwedCell } from './OwedCell.tsx';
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
      {person.data.openBills.length > 0 && <OpenBills person={person.data} lists={lists.data} />}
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

function OpenBills({ person, lists }: { person: PersonDetails; lists: Lists }) {
  return (
    <table className="owed-table">
      <thead>
        <tr>
          <th scope="col">Still open</th>
          <th scope="col">Owes me</th>
          <th scope="col">I owe</th>
        </tr>
      </thead>
      <tbody>
        {person.openBills.map(({ expense, outstanding }) => (
          <tr key={expense.id}>
            <th scope="row">
              <Link className="person-link" to={`/entries/expense/${expense.id}`}>
                {describeEntry(expense, lists).title}
                <span className="entry-detail">
                  {formatShortDay(expense.happenedAt.slice(0, 10))}
                </span>
              </Link>
            </th>
            <OwedCell amount={outstanding} />
            <OwedCell amount={-outstanding} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}
