import { expect, it } from 'vitest';
import { datesOf, defaultDate, spendingLevel, weekdayOf } from '../../src/web/home/calendar.ts';

it('knows the length and weekdays of a month', () => {
  expect(datesOf('2026-02')).toHaveLength(28);
  expect(datesOf('2028-02').at(-1)).toBe('2028-02-29');
  expect(weekdayOf('2026-01-01')).toBe(4);
});

it('opens an older month at its last day with an expense', () => {
  const days = [
    { date: '2020-01-09', spending: 30 },
    { date: '2020-01-31', spending: 30 },
    { date: '2020-01-10', spending: 30 },
  ];
  expect(defaultDate('2020-01', days)).toBe('2020-01-31');
  expect(defaultDate('2020-02', [])).toBe('2020-02-01');
});

it('makes only days above the average stand out', () => {
  const days = [30, 170, 1000].map((spending, index) => ({ date: `2020-01-0${index}`, spending }));
  expect([30, 170, 1000].map((spending) => spendingLevel(spending, days))).toEqual([
    'low',
    'medium',
    'high',
  ]);
  expect(spendingLevel(30, [{ date: '2020-01-01', spending: 30 }])).toBe('medium');
});
