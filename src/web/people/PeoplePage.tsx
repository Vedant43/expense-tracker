import { Link } from 'react-router';
import { sum } from '../../money/index.ts';
import type { PersonBalance } from '../../shared/api.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { formatRupees } from '../format.ts';
import { NamePerson } from './NamePerson.tsx';
import { OwedCell } from './OwedCell.tsx';
import { usePeople } from './usePeople.ts';

export function PeoplePage() {
  const people = usePeople();
  return (
    <>
      <PageHeader title="People">
        <NamePerson label="Add a person" />
      </PageHeader>
      {people.data ? (
        <Balances people={people.data} />
      ) : (
        <QueryStatus error={people.error} onRetry={() => void people.refetch()} />
      )}
    </>
  );
}

function Balances({ people }: { people: PersonBalance[] }) {
  if (people.length === 0) {
    return <p className="muted">Add the people you share bills with. They need no account.</p>;
  }
  // Somebody archived stays in the main list for as long as money is owed.
  const isHidden = ({ archived, owedToMe, iOwe }: PersonBalance) =>
    archived && owedToMe === 0 && iOwe === 0;
  const hidden = people.filter(isHidden);

  return (
    <>
      <dl className="owed-totals">
        <div>
          <dt>Owed to me</dt>
          <dd className="closed-total">{formatRupees(sum(people.map((p) => p.owedToMe)))}</dd>
        </div>
        <div>
          <dt>I owe</dt>
          <dd className="closed-total">{formatRupees(sum(people.map((p) => p.iOwe)))}</dd>
        </div>
      </dl>
      <PeopleTable people={people.filter((person) => !isHidden(person))} />
      <p className="muted">An empty row means you are settled.</p>
      {hidden.length > 0 && (
        <details className="more">
          <summary>Archived</summary>
          <PeopleTable people={hidden} />
        </details>
      )}
    </>
  );
}

function PeopleTable({ people }: { people: PersonBalance[] }) {
  return (
    <table className="owed-table">
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Owes me</th>
          <th scope="col">I owe</th>
        </tr>
      </thead>
      <tbody>
        {people.map(({ id, name, owedToMe, iOwe }) => (
          <tr key={id}>
            <th scope="row">
              <Link className="person-link" to={`/people/${id}`}>
                {name}
              </Link>
            </th>
            <OwedCell amount={owedToMe} />
            <OwedCell amount={iOwe} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}
