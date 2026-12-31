import type { Lists, OpenItem } from '../../shared/api.ts';
import { describeEntry } from '../entries/describeEntry.ts';

export function getItemTitle(item: OpenItem, lists: Lists): string {
  return item.kind === 'bill' ? describeEntry(item.expense, lists).title : 'Credit from a payment';
}
