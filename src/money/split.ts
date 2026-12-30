import { ME, MoneyError, type PersonAmount, type PersonId } from './types.ts';

export const sum = (amounts: Iterable<number>): number => {
  let total = 0;
  for (const amount of amounts) total += amount;
  return total;
};

/**
 * Splits equally in whole rupees. I take any rupees left over:
 * ₹100 for three is ₹34 for me and ₹33 each for the others.
 */
export function equalSplit(total: number, people: PersonId[]): PersonAmount[] {
  if (people.length === 0)
    throw new MoneyError('NO_PEOPLE', 'Choose at least one person to split with.');
  if (new Set(people).size !== people.length)
    throw new MoneyError('DUPLICATE_PERSON', 'Each person can appear only once.');
  const each = Math.floor(total / people.length);
  const left = total - each * people.length;
  const takesRest = people.includes(ME) ? ME : people[0];
  return people.map((person) => ({ person, amount: each + (person === takesRest ? left : 0) }));
}

/**
 * Divides `amount` in proportion to `weights`, in whole rupees. Leftover rupees
 * go to the largest fractions, earliest first. When `amount` is no more than the
 * sum of the weights, no part is ever larger than its own weight.
 */
export function apportion(amount: number, weights: number[]): number[] {
  const totalWeight = sum(weights);
  if (totalWeight === 0) {
    if (amount !== 0)
      throw new MoneyError('NOTHING_TO_DIVIDE', 'There is nothing to divide this amount across.');
    return weights.map(() => 0);
  }
  // BigInt keeps the multiplication exact however large the amounts are.
  const total = BigInt(totalWeight);
  const products = weights.map((weight) => BigInt(weight) * BigInt(amount));
  const parts = products.map((product) => Number(product / total));
  let left = amount - sum(parts);
  const byFraction = products
    .map((product, index) => ({ index, fraction: product % total }))
    .sort((a, b) =>
      a.fraction === b.fraction ? a.index - b.index : a.fraction > b.fraction ? -1 : 1,
    );
  for (const { index } of byFraction) {
    if (left === 0) break;
    parts[index]! += 1;
    left -= 1;
  }
  return parts;
}
