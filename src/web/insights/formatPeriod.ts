import { endOfMonth } from '../../shared/dates.ts';
import { formatMonth, formatShortDay } from '../format.ts';
import type { Period } from './periods.ts';

/** "January 2026", "31 Jan 2026" or "1 Jan 2026 to 15 Jan 2026". */
export function formatPeriod({ from, to }: Period): string {
  const month = from.slice(0, 7);
  if (from === to) return formatShortDay(from);
  if (from === `${month}-01` && to === endOfMonth(month)) return formatMonth(month);
  return `${formatShortDay(from)} to ${formatShortDay(to)}`;
}

export const formatTimes = (count: number) => (count === 1 ? 'once' : `${count} times`);
