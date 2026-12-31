/** The shapes the server and the screens exchange. */

export interface ApiProblem {
  code: string;
  /** Written for the person using the app. */
  message: string;
  /** The form field the problem is about, when there is one. */
  field?: string;
  /** Set when an edit leaves somebody having paid too much. */
  overpayments?: OverpaymentQuestion[];
}

/** Extra money on an edited bill. The owner says what happened to it. */
export interface OverpaymentQuestion {
  personId: string;
  amount: number;
  paidBy: 'them' | 'me';
  /** Other bills with this person that could take all of it. */
  openBills: ExpenseEntry[];
}

export type OverpaymentChoice = { personId: string } & (
  | { kind: 'credit' }
  /** It was handed back now, through this account. */
  | { kind: 'returned'; accountId: string }
  | { kind: 'move'; toBillId: string }
);

export const ENTRY_TYPES = ['expense', 'treat', 'money_in', 'savings', 'transfer'] as const;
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
  description: string;
}

/** One person's part of a bill. */
export interface SplitPart {
  /** The id of a person, or "me". */
  person: string;
  /** What they are responsible for. */
  share: number;
  /** What they actually paid. */
  paid: number;
}

export interface ExpenseEntry extends EntryBase {
  type: 'expense';
  /** Where my money came from. Empty when others paid for everything. */
  accountId: string | null;
  subcategoryId: string;
  place: string;
  notes: string;
  /** People who were there and paid for themselves. They never create a debt. */
  companions: string[];
  /** Set when somebody paid for somebody else. Shares and payments add up to the amount. */
  split: SplitPart[] | null;
  /** Set when this expense is an installment of a loan. */
  loanId: string | null;
  /** Parts of the amount that belong elsewhere. The rest belongs to `subcategoryId`. */
  otherCategories: CategoryPart[];
  /** Names, such as "Goa trip". They group expenses across categories. */
  tags: string[];
  /** What was on the receipt, if listed. Prices never add to the amount. */
  items: Item[];
}

export interface Item {
  name: string;
  /** Empty when the price is not known. */
  amount: number | null;
  /** The line for tax, a tip or a discount. Only this one may be negative. */
  isAdjustment: boolean;
}

export interface CategoryPart {
  subcategoryId: string;
  amount: number;
}

/** Somebody treated me. It costs me nothing, but still counts as a visit. */
export interface TreatEntry extends Omit<EntryBase, 'amount'> {
  type: 'treat';
  /** What it was worth. Empty when I do not know. */
  amount: number | null;
  giverId: string;
  subcategoryId: string;
  place: string;
  notes: string;
}

export interface MoneyInEntry extends EntryBase {
  type: 'money_in';
  accountId: string;
  subcategoryId: string;
  receivedFrom: string;
  notes: string;
}

export interface TransferEntry extends EntryBase {
  type: 'transfer';
  accountId: string;
  toAccountId: string;
}

/** Money saved or invested, or taken back out. Never spending or Money In. */
export interface SavingsEntry extends EntryBase {
  type: 'savings';
  direction: 'add' | 'withdraw';
  /**
   * in_place: only set aside, so no money moves.
   * across:   moved between two of my accounts.
   * external: left my accounts, or came back to them.
   */
  how: 'in_place' | 'across' | 'external';
  subcategoryId: string;
  accountId: string;
  /** Set only for "across". */
  toAccountId: string | null;
}

export type Entry = ExpenseEntry | TreatEntry | MoneyInEntry | SavingsEntry | TransferEntry;

export interface EntryList {
  entries: Entry[];
  /** True when older matches were left out. */
  hasMore: boolean;
}

/** A saved entry that says nearly the same as a new one. */
export interface SimilarEntry {
  entry: Entry | null;
}

/** Money back for an expense. It lowers the cost in the month of the expense. */
export interface Refund {
  /** Made on the device, so sending the same one twice cannot record it twice. */
  id: string;
  billId: string;
  happenedAt: string;
  amount: number;
  /** The id of a person, or "me". */
  receivedBy: string;
  /** Set only when I received the money. */
  accountId: string | null;
  /** Whose share goes down, and by how much. Adds up to the amount. */
  shareReductions: { person: string; amount: number }[];
}

/** What each expense really cost me, by its id: my share, less refunds, plus debts I forgave. */
export type Costs = Record<string, number>;

/** An expense or a treat, with what it cost me in each category. */
export interface SpendingEntry {
  entry: ExpenseEntry | TreatEntry;
  /** After refunds and forgiven debts. */
  parts: CategoryPart[];
}

/** The facts behind the Insights screen, newest first. */
export interface Insights {
  spending: SpendingEntry[];
  moneyIn: MoneyInEntry[];
  savings: SavingsEntry[];
}

/** What the History screen lists. */
export interface History extends EntryList {
  costs: Costs;
  payments: Payment[];
  refunds: (Refund & { expense: ExpenseEntry })[];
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
  /** The name of a drawing, when one was chosen. */
  icon: string | null;
  /** The fallback that every category keeps. */
  isOther: boolean;
  archived: boolean;
}

export type CategoryKind = 'expense' | 'money_in' | 'savings';

export interface Category {
  id: string;
  kind: CategoryKind;
  name: string;
  icon: string | null;
  archived: boolean;
  subcategories: Subcategory[];
}

/** Somebody I share expenses with. They need no account of their own. */
export interface Person {
  id: string;
  name: string;
  archived: boolean;
}

/** The two directions are kept apart. They never cancel each other silently. */
export interface PersonBalance extends Person {
  owedToMe: number;
  iOwe: number;
}

interface OpenItemBase {
  /** The id of the bill, or of the payment the credit came from. */
  id: string;
  happenedAt: string;
  /** Positive when they owe me, negative when I owe them. */
  outstanding: number;
}

/** Something not settled yet: a bill, or credit left over from a payment. */
export type OpenItem =
  (OpenItemBase & { kind: 'bill'; expense: ExpenseEntry }) | (OpenItemBase & { kind: 'credit' });

interface SettlementBase {
  /** Made on the device, so sending the same one twice cannot record it twice. */
  id: string;
  happenedAt: string;
  personId: string;
}

/** What part of a payment is for. Anything not allocated is kept as credit. */
export interface PaymentAllocation {
  kind: OpenItem['kind'];
  id: string;
  amount: number;
}

export interface Payment extends SettlementBase {
  type: 'payment';
  /** Whether I received the money or paid it. */
  direction: 'received' | 'paid';
  accountId: string;
  amount: number;
  allocations: PaymentAllocation[];
}

export interface BillAmount {
  billId: string;
  amount: number;
}

/** Closes bills in opposite directions. No money moves. */
export interface SetOff extends SettlementBase {
  type: 'set_off';
  theyOweMe: BillAmount[];
  iOweThem: BillAmount[];
}

/** I gave up on a debt, so it becomes my own spending in the month of the bill. */
export interface Forgiveness extends SettlementBase, BillAmount {
  type: 'forgiveness';
}

/** The ways to close a debt. They can be recorded and deleted, but not edited. */
export type Settlement = Payment | SetOff | Forgiveness;

export interface PersonDetails extends PersonBalance {
  /** Oldest first. */
  openItems: OpenItem[];
  /** Newest first. */
  settlements: Settlement[];
}

/** Everything the forms offer. */
export interface Loan {
  id: string;
  name: string;
  /** What the thing cost. For information only, and never counted as spending. */
  referenceValue: number | null;
  totalInstallments: number | null;
  /** Paid before using this app. Counts for progress, not for spending. */
  installmentsPaidBefore: number;
  archived: boolean;
}

export interface LoanProgress extends Loan {
  /** Includes the ones paid before using this app. */
  installmentsPaid: number;
  spentSoFar: number;
}

export interface Lists {
  accounts: Account[];
  categories: Category[];
  people: Person[];
  loans: Loan[];
  /** The expenses entered most often, ready to repeat. */
  usuals: ExpenseEntry[];
  /** Texts used before, most recent first. */
  suggestions: {
    descriptions: string[];
    places: string[];
    senders: string[];
    tags: string[];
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
  costs: Costs;
}

/** How many entries were given to another subcategory. */
export interface MovedEntries {
  count: number;
}
