/** Calendar dates are "YYYY-MM-DD" text, so they compare and sort correctly as they are. */

const DAY_MS = 86_400_000;

const toTime = (date: string) => new Date(`${date}T00:00:00Z`).getTime();

export function addDays(date: string, count: number): string {
  return new Date(toTime(date) + count * DAY_MS).toISOString().slice(0, 10);
}

/** Counts both ends, so a single day is 1. */
export function countDays(from: string, to: string): number {
  return Math.round((toTime(to) - toTime(from)) / DAY_MS) + 1;
}

/** 0 is Sunday. */
export function getWeekday(date: string): number {
  return new Date(toTime(date)).getUTCDay();
}

export function endOfMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(Date.UTC(year!, monthNumber, 0)).toISOString().slice(0, 10);
}
