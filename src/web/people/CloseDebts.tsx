import { useState } from 'react';
import { Link } from 'react-router';
import type { Lists, PersonDetails } from '../../shared/api.ts';
import { ForgiveSheet } from './ForgiveSheet.tsx';
import { SetOffSheet } from './SetOffSheet.tsx';
import { UseCreditSheet } from './UseCreditSheet.tsx';

/** The ways to close a debt. Only the ones that apply are offered. */
export function CloseDebts({ person, lists }: { person: PersonDetails; lists: Lists }) {
  const [openSheet, setOpenSheet] = useState<'set_off' | 'forgive' | 'use_credit'>();
  const bills = person.openItems.filter(({ kind }) => kind === 'bill');
  const theyOweMe = bills.filter(({ outstanding }) => outstanding > 0);
  const iOweThem = bills.filter(({ outstanding }) => outstanding < 0);
  const credits = person.openItems.filter(
    (item) => item.kind === 'credit' && (item.outstanding < 0 ? theyOweMe : iOweThem).length > 0,
  );
  const close = () => setOpenSheet(undefined);

  return (
    <>
      <p className="split-shortcuts">
        {credits.length > 0 && (
          <button className="text-button" onClick={() => setOpenSheet('use_credit')}>
            Use credit
          </button>
        )}
        {theyOweMe.length > 0 && iOweThem.length > 0 && (
          <button className="text-button" onClick={() => setOpenSheet('set_off')}>
            Set off
          </button>
        )}
        {theyOweMe.length > 0 && (
          <button className="text-button" onClick={() => setOpenSheet('forgive')}>
            Forgive a debt
          </button>
        )}
      </p>
      <Link className="button wide-button" to={`/people/${person.id}/pay`}>
        Record a payment
      </Link>
      {openSheet === 'use_credit' && credits.length > 0 && (
        <UseCreditSheet
          person={person}
          credits={credits}
          bills={bills}
          lists={lists}
          onClose={close}
        />
      )}
      {openSheet === 'set_off' && (
        <SetOffSheet
          person={person}
          theyOweMe={theyOweMe}
          iOweThem={iOweThem}
          lists={lists}
          onClose={close}
        />
      )}
      {openSheet === 'forgive' && (
        <ForgiveSheet person={person} bills={theyOweMe} lists={lists} onClose={close} />
      )}
    </>
  );
}
