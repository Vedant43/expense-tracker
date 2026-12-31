import { expect, it } from 'vitest';
import {
  cutPeriod,
  getEarlierPeriod,
  getPresets,
  getSteps,
} from '../../src/web/insights/periods.ts';

it('offers this month so far, last month and three months', () => {
  expect(getPresets('2026-03-15')).toEqual({
    month: { from: '2026-03-01', to: '2026-03-15' },
    last: { from: '2026-02-01', to: '2026-02-28' },
    three: { from: '2026-01-01', to: '2026-03-15' },
  });
});

it.each([
  ['part of a month', '2026-03-01', '2026-03-15', { from: '2026-02-01', to: '2026-02-15' }],
  ['a whole month', '2026-02-01', '2026-02-28', { from: '2026-01-01', to: '2026-01-31' }],
  [
    'a day the last month lacks',
    '2026-03-30',
    '2026-03-30',
    { from: '2026-02-28', to: '2026-02-28' },
  ],
  ['more than one month', '2026-02-20', '2026-03-05', undefined],
])('compares %s with the same days before', (_name, from, to, earlier) => {
  expect(getEarlierPeriod({ from, to })).toEqual(earlier);
});

it('cuts a period into weeks from Monday, with shorter ends', () => {
  // 1 January 2026 was a Thursday.
  expect(cutPeriod({ from: '2026-01-01', to: '2026-01-13' }, 'week')).toEqual([
    { from: '2026-01-01', to: '2026-01-04' },
    { from: '2026-01-05', to: '2026-01-11' },
    { from: '2026-01-12', to: '2026-01-13' },
  ]);
  expect(cutPeriod({ from: '2025-12-30', to: '2026-01-01' }, 'month')).toHaveLength(2);
  expect(cutPeriod({ from: '2025-12-30', to: '2026-01-01' }, 'day')).toHaveLength(3);
});

it('offers only steps that make a readable chart', () => {
  expect(getSteps({ from: '2026-01-01', to: '2026-01-07' })).toEqual(['day']);
  expect(getSteps({ from: '2026-01-01', to: '2026-01-31' })).toEqual(['day', 'week']);
  expect(getSteps({ from: '2024-01-01', to: '2026-01-31' })).toEqual(['month']);
});
