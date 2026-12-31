import type { OpenItem, Payment } from '../../shared/api.ts';

/** The items a payment in this direction can close, oldest first. */
export function getPayableItems(items: OpenItem[], direction: Payment['direction']): OpenItem[] {
  return items.filter(({ outstanding }) =>
    direction === 'received' ? outstanding > 0 : outstanding < 0,
  );
}

/** Closes the oldest items first, for as long as the amount lasts. */
export function allocateOldestFirst(items: OpenItem[], amount: number): Map<string, number> {
  let left = amount;
  const allocated = new Map<string, number>();
  for (const { id, outstanding } of items) {
    const part = Math.min(left, Math.abs(outstanding));
    allocated.set(id, part);
    left -= part;
  }
  return allocated;
}
