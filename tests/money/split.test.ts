import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { apportion, equalSplit, ME, sum } from '../../src/money/index.ts';
import { rows } from './helpers.ts';

describe('equalSplit', () => {
  it('gives me the leftover rupees', () => {
    expect(equalSplit(100, ['rahul', ME, 'priya'])).toEqual(
      rows({ rahul: 33, [ME]: 34, priya: 33 }),
    );
    expect(equalSplit(101, [ME, 'rahul', 'priya'])).toEqual(
      rows({ [ME]: 35, rahul: 33, priya: 33 }),
    );
  });

  it('gives them to the first person when I am not included', () => {
    expect(equalSplit(100, ['rahul', 'priya', 'cousin'])).toEqual(
      rows({ rahul: 34, priya: 33, cousin: 33 }),
    );
  });

  it('always adds up, and everyone but me pays the same', async () => {
    const total = fc.integer({ min: 0, max: 1e9 });
    const peopleCount = fc.integer({ min: 1, max: 20 });
    await fc.assert(
      fc.property(total, peopleCount, (amount, count) => {
        const friends = Array.from({ length: count - 1 }, (_, index) => `friend${index}`);
        const amounts = equalSplit(amount, [ME, ...friends]).map((part) => part.amount);
        expect(sum(amounts)).toBe(amount);
        expect(new Set(amounts.slice(1)).size).toBeLessThanOrEqual(1);
      }),
    );
  });
});

describe('apportion', () => {
  it('divides in proportion', () => {
    expect(apportion(300, [600, 300])).toEqual([200, 100]);
    expect(apportion(100, [1, 1, 1])).toEqual([34, 33, 33]);
  });

  it('always adds up, and no part exceeds its weight', async () => {
    const weights = fc.array(fc.integer({ min: 1, max: 5000 }), { minLength: 1, maxLength: 6 });
    const fraction = fc.double({ min: 0, max: 1, noNaN: true });
    await fc.assert(
      fc.property(weights, fraction, (parts, share) => {
        const amount = Math.floor(sum(parts) * share);
        const result = apportion(amount, parts);
        expect(sum(result)).toBe(amount);
        expect(result.every((part, index) => part >= 0 && part <= parts[index]!)).toBe(true);
      }),
    );
  });
});
