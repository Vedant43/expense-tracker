import type { Grouping } from './groups.ts';
import type { Period } from './periods.ts';

/** The address of the entries behind a figure. Without a group, it is every entry of the period. */
export function getEntriesAddress(
  { from, to }: Period,
  group?: { grouping: Grouping; id: string },
): string {
  const query = new URLSearchParams({ from, to });
  if (group) {
    query.set('by', group.grouping);
    query.set('group', group.id);
  }
  return `/insights/entries?${query.toString()}`;
}
