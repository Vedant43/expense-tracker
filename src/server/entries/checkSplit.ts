import { checkLedger } from '../../money/index.ts';
import type { ExpenseEntry } from '../../shared/api.ts';
import { ME } from '../../shared/split.ts';
import { RequestError } from '../errors.ts';
import { toLedger } from '../overview/ledger.ts';

/** Checks who shares an expense and who paid, using the same rules as the reports. */
export function checkSplit(entry: ExpenseEntry): void {
  const { split, companions, accountId } = entry;
  const refuse = (message: string, field = 'split') => {
    throw new RequestError(400, 'BAD_SPLIT', message, field);
  };

  if (split) {
    const me = split.find(({ person }) => person === ME);
    if (!me) refuse('You must be part of the bill.');
    if (companions.length > 0) refuse('Everyone who was there must be part of the split.');
    if (me?.paid === 0 && accountId) refuse('You paid nothing, so leave out the account.');
  }

  const [problem] = checkLedger(toLedger([entry]), entry.happenedAt.slice(0, 10));
  if (problem) {
    refuse(problem.message, problem.code === 'ACCOUNT_REQUIRED' ? 'accountId' : 'split');
  }
}
