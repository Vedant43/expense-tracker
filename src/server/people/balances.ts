import { balances, billPositions, type Balance } from '../../money/index.ts';
import type { OpenBill, PersonBalance, PersonDetails } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';
import { loadLedger } from '../overview/ledger.ts';
import { getPeople } from './service.ts';

const SETTLED: Balance = { owedToMe: 0, iOwe: 0 };

/** Archived people are left out once nothing is owed. */
export async function getPeopleWithBalances(tx: Transaction): Promise<PersonBalance[]> {
  const people = await getPeople(tx);
  const { ledger } = await loadLedger(tx);
  const { byPerson } = balances(ledger);
  return people
    .map((person) => ({ ...person, ...(byPerson.get(person.id) ?? SETTLED) }))
    .filter(({ archived, owedToMe, iOwe }) => !archived || owedToMe > 0 || iOwe > 0);
}

export async function getPersonDetails(
  tx: Transaction,
  id: string,
): Promise<PersonDetails | undefined> {
  const person = (await getPeople(tx)).find((candidate) => candidate.id === id);
  if (!person) return undefined;

  const { entries, ledger } = await loadLedger(tx);
  const outstandingByBill = new Map(
    billPositions(ledger)
      .filter((position) => position.person === id && position.outstanding !== 0)
      .map(({ billId, outstanding }) => [billId, outstanding]),
  );
  const openBills = entries.flatMap((entry): OpenBill[] => {
    const outstanding = outstandingByBill.get(entry.id);
    return entry.type === 'expense' && outstanding ? [{ expense: entry, outstanding }] : [];
  });
  return {
    ...person,
    ...(balances(ledger).byPerson.get(id) ?? SETTLED),
    openBills: openBills.reverse(), // Entries are newest first.
  };
}
