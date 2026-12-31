import type { CategoryKind } from '../../shared/api.ts';

export const CATEGORY_KINDS: { kind: CategoryKind; title: string }[] = [
  { kind: 'expense', title: 'Expense categories' },
  { kind: 'money_in', title: 'Money In categories' },
  { kind: 'savings', title: 'Savings categories' },
];
