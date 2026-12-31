import { equalSplit, ME } from '../../money/index.ts';
import type { ExpenseEntry, SplitPart } from '../../shared/api.ts';
import { parseAmount, type Draft } from './draft.ts';

/**
 * own:   everyone paid for themselves, so there is no split.
 * cover: somebody paid for somebody else.
 * treat: I paid for everyone and want nothing back.
 */
export type PayMode = 'own' | 'cover' | 'treat';

type SplitFields = Pick<Draft<ExpenseEntry>, 'amount' | 'companions' | 'split'>;

/** Everyone who was there, except me. */
export function getOthers({ companions, split }: SplitFields): string[] {
  return split?.map(({ person }) => person).filter((person) => person !== ME) ?? companions;
}

export function getPayMode({ split }: SplitFields): PayMode {
  if (!split) return 'own';
  const others = split.filter(({ person }) => person !== ME);
  return others.every(({ share, paid }) => share === 0 && paid === 0) ? 'treat' : 'cover';
}

/** The fields to change when who was there, or who paid, is chosen again. */
export function splitBetween(
  others: string[],
  mode: PayMode,
  amount: string,
): Pick<SplitFields, 'companions' | 'split'> {
  if (mode === 'own' || others.length === 0) return { companions: others, split: null };

  const total = toTotal(amount);
  const people = [ME, ...others];
  const shares = mode === 'treat' ? [{ person: ME, amount: total }] : equalSplit(total, people);
  const split = people.map((person) => ({
    person,
    share: shares.find((share) => share.person === person)?.amount ?? 0,
    paid: person === ME ? total : 0,
  }));
  return { companions: [], split };
}

/** Keeps equal shares equal and a single payer paying it all. Amounts set by hand stay. */
export function resizeSplit(
  split: SplitPart[],
  mode: PayMode,
  oldAmount: string,
  newAmount: string,
): SplitPart[] {
  const wasEqual = isEqualSplit(split, toTotal(oldAmount));
  const payers = split.filter(({ paid }) => paid > 0);
  const payer = payers.length > 1 ? undefined : (payers[0]?.person ?? ME);

  let resized = split;
  if (mode === 'treat') {
    resized = split.map((part) =>
      part.person === ME ? { ...part, share: toTotal(newAmount) } : part,
    );
  } else if (wasEqual) resized = shareEqually(resized, newAmount);
  return payer ? payAllBy(resized, payer, newAmount) : resized;
}

export function shareEqually(split: SplitPart[], amount: string): SplitPart[] {
  const shares = equalSplit(
    toTotal(amount),
    split.map(({ person }) => person),
  );
  return split.map((part, index) => ({ ...part, share: shares[index]!.amount }));
}

export function payAllBy(split: SplitPart[], payer: string, amount: string): SplitPart[] {
  return split.map((part) => ({ ...part, paid: part.person === payer ? toTotal(amount) : 0 }));
}

function isEqualSplit(split: SplitPart[], total: number): boolean {
  const people = split.map(({ person }) => person);
  return equalSplit(total, people).every(({ amount }, index) => amount === split[index]!.share);
}

/** Nothing can be divided until a whole number has been typed. */
export function toTotal(amount: string): number {
  const total = parseAmount(amount);
  return Number.isSafeInteger(total) && total > 0 ? total : 0;
}
