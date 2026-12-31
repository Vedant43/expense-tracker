import { balances, billPositions, credits, type Balance, type Ledger } from '../../money/index.ts';
import type {
  Entry,
  OpenItem,
  PersonBalance,
  PersonDetails,
  Settlement,
} from '../../shared/api.ts';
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

  const { entries, settlements, ledger } = await loadLedger(tx);
  const theirSettlements = settlements.filter(({ personId }) => personId === id);
  const openItems = [
    ...findOpenBills(ledger, entries, id),
    ...findCredits(ledger, theirSettlements),
  ].sort((first, second) => first.happenedAt.localeCompare(second.happenedAt));

  return {
    ...person,
    ...(balances(ledger).byPerson.get(id) ?? SETTLED),
    openItems,
    settlements: theirSettlements,
  };
}

function findOpenBills(ledger: Ledger, entries: Entry[], personId: string): OpenItem[] {
  const outstandingByBill = new Map(
    billPositions(ledger)
      .filter(({ person }) => person === personId)
      .map(({ billId, outstanding }) => [billId, outstanding]),
  );
  return entries.flatMap((entry): OpenItem[] => {
    const outstanding = outstandingByBill.get(entry.id);
    if (entry.type !== 'expense' || !outstanding) return [];
    const { id, happenedAt } = entry;
    return [{ kind: 'bill', id, happenedAt, outstanding, expense: entry }];
  });
}

function findCredits(ledger: Ledger, theirSettlements: Settlement[]): OpenItem[] {
  const amountsById = new Map(
    credits(ledger).map((credit) => [credit.settlementId, credit.amount]),
  );
  return theirSettlements.flatMap(({ id, happenedAt }): OpenItem[] => {
    const outstanding = amountsById.get(id);
    return outstanding ? [{ kind: 'credit', id, happenedAt, outstanding }] : [];
  });
}
