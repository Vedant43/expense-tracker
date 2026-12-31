import type { DaySpending } from '../../shared/api.ts';
import { localNow } from '../localTime.ts';

/** Every date of a "YYYY-MM" month. */
export function datesOf(month: string): string[] {
  const [year, monthNumber] = month.split('-').map(Number);
  const dayCount = new Date(Date.UTC(year!, monthNumber, 0)).getUTCDate();
  return Array.from(
    { length: dayCount },
    (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`,
  );
}

/** 0 is Sunday. */
export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** Today, or for another month the last day with an expense. */
export function defaultDate(month: string, days: DaySpending[]): string {
  const today = localNow().slice(0, 10);
  if (today.startsWith(month)) return today;
  const latest = days.map(({ date }) => date).toSorted();
  return latest.at(-1) ?? `${month}-01`;
}

export type SpendingLevel = 'low' | 'medium' | 'high';

/** Compares a day with the average of the days that have an expense. */
export function spendingLevel(spending: number, days: DaySpending[]): SpendingLevel {
  const average = days.reduce((total, day) => total + day.spending, 0) / days.length;
  // With a single day, or equal days, nothing stands out.
  if (spending > average) return 'high';
  return spending > average / 4 ? 'medium' : 'low';
}
