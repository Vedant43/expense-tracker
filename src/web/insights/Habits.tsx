import { Link } from 'react-router';
import type { Lists, SpendingEntry } from '../../shared/api.ts';
import { countDays } from '../../shared/dates.ts';
import { formatNumber, formatRupees } from '../format.ts';
import { getEntriesAddress } from './entriesAddress.ts';
import { formatTimes } from './formatPeriod.ts';
import { getCost, groupSpending } from './groups.ts';
import type { Period } from './periods.ts';

const MAX_HABITS = 5;
const LEAST_TIMES = 3;

interface HabitsProps {
  period: Period;
  spending: SpendingEntry[];
  lists: Lists;
}

/** What happens most often, however little it costs. */
export function Habits({ period, spending, lists }: HabitsProps) {
  const treats = spending.filter(({ entry }) => entry.type === 'treat');
  const habits = groupSpending(spending, 'subcategory', lists)
    .filter(({ count }) => count >= LEAST_TIMES)
    .sort((first, second) => second.count - first.count)
    .slice(0, MAX_HABITS);
  const items = countItems(spending)
    .filter(({ count }) => count >= LEAST_TIMES)
    .slice(0, MAX_HABITS);
  const daysWithSpending = new Set(
    spending.filter((item) => getCost(item) > 0).map(({ entry }) => entry.happenedAt.slice(0, 10)),
  ).size;

  function describe(id: string, count: number, amount: number): string {
    const free = treats.filter(({ entry }) => entry.subcategoryId === id).length;
    return free > 0
      ? `${free} of them free`
      : `about ${formatRupees(Math.round(amount / count))} each time`;
  }

  return (
    <section>
      <h2>What you do most</h2>
      {habits.length === 0 && (
        <p className="muted">Nothing happened {LEAST_TIMES} times or more.</p>
      )}
      {habits.length > 0 && (
        <table className="owed-table" aria-label="What you do most">
          <tbody>
            {habits.map(({ id, name, count, amount }) => (
              <tr key={id}>
                <th scope="row">
                  <Link
                    className="person-link"
                    to={getEntriesAddress(period, { grouping: 'subcategory', id })}
                  >
                    {name}
                    <span className="entry-detail">{describe(id, count, amount)}</span>
                  </Link>
                </th>
                <td>{formatTimes(count)}</td>
                <td>{formatNumber(amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {items.length > 0 && (
        <p>
          Bought most: {items.map(({ name, count }) => `${name} ${formatTimes(count)}`).join(', ')}.
        </p>
      )}
      {treats.length > 0 && <p>You were treated {formatTimes(treats.length)}.</p>}
      <p>
        {daysWithSpending} days with spending,{' '}
        {countDays(period.from, period.to) - daysWithSpending} without.
      </p>
    </section>
  );
}

/** How many expenses list each item, the most frequent first. */
function countItems(spending: SpendingEntry[]): { name: string; count: number }[] {
  const counts = new Map<string, { name: string; count: number }>();
  for (const { entry } of spending) {
    if (entry.type === 'treat') continue;
    const names = entry.items.filter(({ isAdjustment }) => !isAdjustment).map(({ name }) => name);
    for (const name of new Map(names.map((item) => [item.toLowerCase(), item])).values()) {
      const key = name.toLowerCase();
      counts.set(key, { name, count: (counts.get(key)?.count ?? 0) + 1 });
    }
  }
  return [...counts.values()].sort((first, second) => second.count - first.count);
}
