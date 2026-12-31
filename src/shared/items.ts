import type { Item } from './api.ts';

/**
 * How much of the total no item explains. Negative when the items cost more.
 * Undefined while an item has no price, because then nothing can be compared.
 */
export function getUnlistedAmount(items: Item[], total: number): number | undefined {
  let unlisted = total;
  for (const { amount } of items) {
    if (amount === null) return undefined;
    unlisted -= amount;
  }
  return items.length === 0 ? undefined : unlisted;
}
