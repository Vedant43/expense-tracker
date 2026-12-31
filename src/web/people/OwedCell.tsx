import { formatNumber } from '../format.ts';

/** Stays empty when there is nothing to show, like a column in an account book. */
export function OwedCell({ amount }: { amount: number }) {
  return <td>{amount > 0 && formatNumber(amount)}</td>;
}
