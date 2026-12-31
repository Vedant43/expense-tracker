/** The shapes the server and the screens exchange. */

export interface ApiProblem {
  code: string;
  /** Written for the person using the app. */
  message: string;
  /** The form field the problem is about, when there is one. */
  field?: string;
}

export const ENTRY_TYPES = ['expense', 'money_in', 'transfer'] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];

interface EntryBase {
  /** Made on the device, so sending the same save twice cannot create two entries. */
  id: string;
  /** Goes up with every save. 0 means the entry has never been saved. */
  version: number;
  /** Local clock time, "YYYY-MM-DDTHH:MM:SS". */
  happenedAt: string;
  /** Whole rupees. */
  amount: number;
  accountId: string;
  description: string;
}

export interface ExpenseEntry extends EntryBase {
  type: 'expense';
  subcategoryId: string;
  place: string;
  notes: string;
}

export interface MoneyInEntry extends EntryBase {
  type: 'money_in';
  subcategoryId: string;
  receivedFrom: string;
  notes: string;
}

export interface TransferEntry extends EntryBase {
  type: 'transfer';
  toAccountId: string;
}

export type Entry = ExpenseEntry | MoneyInEntry | TransferEntry;

export interface EntryList {
  entries: Entry[];
  /** True when older matches were left out. */
  hasMore: boolean;
}

export interface Account {
  id: string;
  name: string;
  isDefault: boolean;
  archived: boolean;
}

export interface Subcategory {
  id: string;
  name: string;
  archived: boolean;
}

export type CategoryKind = 'expense' | 'money_in' | 'savings';

export interface Category {
  id: string;
  kind: CategoryKind;
  name: string;
  archived: boolean;
  subcategories: Subcategory[];
}

/** Somebody I share expenses with. They need no account of their own. */
export interface Person {
  id: string;
  name: string;
  archived: boolean;
}

/** Everything the forms offer. */
export interface Lists {
  accounts: Account[];
  categories: Category[];
  people: Person[];
  /** The expenses entered most often, ready to repeat. */
  usuals: ExpenseEntry[];
  /** Texts used before, most recent first. */
  suggestions: {
    descriptions: string[];
    places: string[];
    senders: string[];
  };
}

export interface MonthSpending {
  month: string;
  spending: number;
}

export interface DaySpending {
  /** "YYYY-MM-DD" */
  date: string;
  spending: number;
}

export interface HomeSummary {
  /** "YYYY-MM" */
  month: string;
  spending: number;
  moneyIn: number;
  netContributions: number;
  netCashFlow: number;
  owedToMe: number;
  iOwe: number;
  /** Six months, oldest first. */
  trend: MonthSpending[];
  /** The days of the month that have an expense, in no particular order. */
  days: DaySpending[];
  /** Every entry of the month, newest first. */
  entries: Entry[];
}
