import { ME, sum } from '../../money/index.ts';
import { getWeekday } from '../../shared/dates.ts';
import type { Lists, SpendingEntry } from '../../shared/api.ts';
import { findSubcategoryName } from '../entries/describeEntry.ts';

/** The part of one entry that belongs to a group. */
interface Slice {
  id: string;
  name: string;
  amount: number;
}

export interface Group {
  id: string;
  name: string;
  /** How many entries, treats included. */
  count: number;
  amount: number;
}

export const GROUPINGS = ['category', 'subcategory', 'place', 'person', 'account', 'tag'] as const;
/** "when" is the weekday with the time of day, which has a table of its own. */
export type Grouping = (typeof GROUPINGS)[number] | 'when';

export const isGrouping = (value: string | null): value is Grouping =>
  value === 'when' || GROUPINGS.some((grouping) => grouping === value);

export const NO_PLACE = 'none';

export const getCost = ({ parts }: SpendingEntry) => sum(parts.map(({ amount }) => amount));

/** Where one entry belongs. More than one group is possible, such as two friends. */
export function getSlices(item: SpendingEntry, grouping: Grouping, lists: Lists): Slice[] {
  const { entry, parts } = item;
  const amount = getCost(item);
  const whole = (id: string, name: string): Slice => ({ id, name, amount });

  switch (grouping) {
    case 'category':
      return mergeSlices(
        parts.map((part) => {
          const category = lists.categories.find(({ subcategories }) =>
            subcategories.some(({ id }) => id === part.subcategoryId),
          );
          const { id = '', name = 'Unknown' } = category ?? {};
          return { id, name, amount: part.amount };
        }),
      );
    case 'subcategory':
      return parts.map((part) => ({
        id: part.subcategoryId,
        name: findSubcategoryName(lists, part.subcategoryId),
        amount: part.amount,
      }));
    case 'place':
      return [whole(entry.place.toLowerCase() || NO_PLACE, entry.place || 'No place')];
    case 'person': {
      const people = getPeople(item);
      if (people.length === 0) return [whole(ME, 'Only me')];
      return people.map((id) =>
        whole(id, lists.people.find((person) => person.id === id)?.name ?? 'Unknown'),
      );
    }
    case 'account': {
      if (entry.type === 'treat') return [];
      const account = lists.accounts.find(({ id }) => id === entry.accountId);
      return [account ? whole(account.id, account.name) : whole('others', 'Paid by others')];
    }
    case 'tag':
      return entry.type === 'treat' ? [] : entry.tags.map((tag) => whole(tag, tag));
    case 'when': {
      const { id, name } = getMoment(entry.happenedAt);
      return [whole(id, name)];
    }
  }
}

function getPeople({ entry }: SpendingEntry): string[] {
  if (entry.type === 'treat') return [entry.giverId];
  const others = entry.split?.map(({ person }) => person).filter((person) => person !== ME);
  return others ?? entry.companions;
}

function mergeSlices(slices: Slice[]): Slice[] {
  const merged = new Map<string, Slice>();
  for (const slice of slices) {
    const amount = (merged.get(slice.id)?.amount ?? 0) + slice.amount;
    merged.set(slice.id, { ...slice, amount });
  }
  return [...merged.values()];
}

/** The largest amount first. */
export function groupSpending(items: SpendingEntry[], grouping: Grouping, lists: Lists): Group[] {
  const groups = new Map<string, Group>();
  for (const item of items) {
    for (const { id, name, amount } of getSlices(item, grouping, lists)) {
      const group = groups.get(id) ?? { id, name, count: 0, amount: 0 };
      groups.set(id, { ...group, count: group.count + 1, amount: group.amount + amount });
    }
  }
  return [...groups.values()].sort(
    (first, second) => second.amount - first.amount || second.count - first.count,
  );
}

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Night runs past midnight, so it also covers the hours before the morning. */
export const TIMES_OF_DAY = [
  { name: 'Morning', fromHour: 5 },
  { name: 'Afternoon', fromHour: 12 },
  { name: 'Evening', fromHour: 17 },
  { name: 'Night', fromHour: 21 },
];

export const getMomentId = (weekday: number, time: string) => `${WEEKDAYS[weekday]} ${time}`;

function getMoment(happenedAt: string): { id: string; name: string } {
  const hour = Number(happenedAt.slice(11, 13));
  const time = TIMES_OF_DAY.findLast(({ fromHour }) => hour >= fromHour)?.name ?? 'Night';
  const id = getMomentId(getWeekday(happenedAt.slice(0, 10)), time);
  return { id, name: id };
}
