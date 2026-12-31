import type { Entry, ExpenseEntry } from '../../shared/api.ts';

const MAX_USUALS = 4;
const LEAST_REPEATS = 2;

/**
 * The expenses entered most often, each as its latest copy. The amount may differ
 * between copies, because petrol is still the same habit at another price.
 * `entries` must be newest first.
 */
export function findUsuals(entries: Entry[]): ExpenseEntry[] {
  const habits = new Map<string, { latest: ExpenseEntry; count: number }>();
  for (const entry of entries) {
    // A split depends on who was there, so it is not a habit to repeat in one tap.
    if (entry.type !== 'expense' || entry.split) continue;
    const key = JSON.stringify([entry.subcategoryId, entry.description, entry.place]);
    const habit = habits.get(key);
    if (habit) habit.count += 1;
    else habits.set(key, { latest: entry, count: 1 });
  }

  return [...habits.values()]
    .filter(({ count }) => count >= LEAST_REPEATS)
    .sort((first, second) => second.count - first.count)
    .slice(0, MAX_USUALS)
    .map(({ latest }) => latest);
}
