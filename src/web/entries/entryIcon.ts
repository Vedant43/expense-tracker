import type { Entry, Lists } from '../../shared/api.ts';
import type { IconName } from '../components/Icon.tsx';

/** Icons for the starting lists. Anything renamed or added gets a plain label. */
const SUBCATEGORY_ICONS: Record<string, IconName> = {
  Coffee: 'cup',
  'Pantry Snacks': 'snack',
  Events: 'ticket',
  Software: 'monitor',
  Rent: 'house',
  Internet: 'wifi',
  Gifts: 'gift',
  Petrol: 'scooter',
  Maintenance: 'wrench',
  'Auto / Cab': 'taxi',
  Medicine: 'pill',
};

const CATEGORY_ICONS: Record<string, IconName> = {
  'Food & Drinks': 'knifeFork',
  Entertainment: 'clapperboard',
  'Learning & Exploration': 'book',
  Utilities: 'electricity',
  Social: 'people',
  Transport: 'scooter',
  Shopping: 'tShirt',
  'Financial Expenses': 'bank',
  'Health & Fitness': 'heart',
  Miscellaneous: 'dots',
  Employment: 'briefcase',
  'Family Support': 'house',
  'Gifts & Occasions': 'gift',
  'Additional Earnings': 'coins',
  Savings: 'seedling',
  Investments: 'coins',
};

export function categoryIcon(categoryName: string): IconName {
  return CATEGORY_ICONS[categoryName] ?? 'label';
}

export function entryIcon(entry: Entry, lists: Lists): IconName {
  if (entry.type === 'transfer') return 'transfer';
  if (entry.type === 'savings') return 'seedling';
  for (const category of lists.categories) {
    const subcategory = category.subcategories.find(({ id }) => id === entry.subcategoryId);
    if (subcategory) return SUBCATEGORY_ICONS[subcategory.name] ?? categoryIcon(category.name);
  }
  return 'label';
}
