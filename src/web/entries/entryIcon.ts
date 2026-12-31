import type { Category, Entry, Lists } from '../../shared/api.ts';
import { isIconName, type IconName } from '../components/Icon.tsx';

/** Icons for the starting lists, until another one is chosen in Settings. */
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

type NameAndIcon = Pick<Category, 'name' | 'icon'>;

export function categoryIcon({ name, icon }: NameAndIcon): IconName {
  return isIconName(icon) ? icon : (CATEGORY_ICONS[name] ?? 'label');
}

export function subcategoryIcon({ name, icon }: NameAndIcon, category: NameAndIcon): IconName {
  return isIconName(icon) ? icon : (SUBCATEGORY_ICONS[name] ?? categoryIcon(category));
}

export function entryIcon(entry: Entry, lists: Lists): IconName {
  if (entry.type === 'transfer') return 'transfer';
  if (entry.type === 'savings') return 'seedling';
  for (const category of lists.categories) {
    const subcategory = category.subcategories.find(({ id }) => id === entry.subcategoryId);
    if (subcategory) return subcategoryIcon(subcategory, category);
  }
  return 'label';
}
