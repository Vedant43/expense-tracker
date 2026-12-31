import { addDays, countDays, endOfMonth, getWeekday } from '../../shared/dates.ts';
import { addMonths } from '../../shared/months.ts';

export interface Period {
  /** Both "YYYY-MM-DD", and both included. */
  from: string;
  to: string;
}

export type PresetId = 'month' | 'last' | 'three';
export type Step = 'day' | 'week' | 'month';

export function getPresets(today: string): Record<PresetId, Period> {
  const month = today.slice(0, 7);
  const lastMonth = addMonths(month, -1);
  return {
    month: { from: `${month}-01`, to: today },
    last: { from: `${lastMonth}-01`, to: endOfMonth(lastMonth) },
    three: { from: `${addMonths(month, -2)}-01`, to: today },
  };
}

/**
 * The same days one month earlier, so half a month is never compared with a whole one.
 * Only for dates inside a single month.
 */
export function getEarlierPeriod({ from, to }: Period): Period | undefined {
  const month = from.slice(0, 7);
  if (month !== to.slice(0, 7)) return undefined;

  const earlierMonth = addMonths(month, -1);
  const lastDay = endOfMonth(earlierMonth);
  const move = (date: string) => {
    const moved = `${earlierMonth}${date.slice(7)}`;
    return moved > lastDay ? lastDay : moved;
  };
  return { from: move(from), to: to === endOfMonth(month) ? lastDay : move(to) };
}

const MAX_DAILY_BARS = 62;
const DAYS_IN_TWO_WEEKS = 14;

/** Leaves out steps that would give too many bars to tap, or only one. */
export function getSteps({ from, to }: Period): Step[] {
  const days = countDays(from, to);
  const steps: Step[] = [];
  if (days <= MAX_DAILY_BARS) steps.push('day');
  if (days >= DAYS_IN_TWO_WEEKS && days <= MAX_DAILY_BARS * 7) steps.push('week');
  if (from.slice(0, 7) !== to.slice(0, 7)) steps.push('month');
  return steps;
}

/** Cuts a period into days, weeks from Monday, or months. The ends may be shorter. */
export function cutPeriod({ from, to }: Period, step: Step): Period[] {
  const pieces: Period[] = [];
  for (let start = from; start <= to;) {
    const end = getEnd(start, step);
    pieces.push({ from: start, to: end > to ? to : end });
    start = addDays(end, 1);
  }
  return pieces;
}

function getEnd(start: string, step: Step): string {
  switch (step) {
    case 'day':
      return start;
    case 'week':
      return addDays(start, (7 - getWeekday(start)) % 7);
    case 'month':
      return endOfMonth(start.slice(0, 7));
  }
}
