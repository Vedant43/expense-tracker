/**
 * The facts we store. Every total in the app is calculated from these,
 * so correcting one fact corrects every report.
 *
 * Amounts are whole rupees. Dates are local calendar dates, "YYYY-MM-DD".
 */

export const ME = 'me';
/** `ME`, or the id of a contact. */
export type PersonId = string;

export interface PersonAmount {
  person: PersonId;
  amount: number;
}

/** Part of a bill that belongs to one subcategory. Most bills have exactly one. */
export interface BillLine {
  id: string;
  subcategoryId: string;
  amount: number;
  /** Set only when the owner overrides the proportional split of their share. */
  myAmount?: number;
}

export interface BillPayment extends PersonAmount {
  /** Required when I pay; absent when somebody else pays. */
  accountId?: string;
}

/**
 * An expense. When everyone paid for themselves, the bill holds only my amount
 * and the companions are just context, so no debt can appear.
 */
export interface Bill {
  id: string;
  date: string;
  total: number;
  lines: BillLine[];
  /** Who is responsible for how much. Adds up to `total`. */
  shares: PersonAmount[];
  /** Who actually paid how much. Adds up to `total`. */
  payments: BillPayment[];
  /** People who were there but have no share or payment here. */
  companions?: PersonId[];
  /** Set when this bill is an installment of a loan. */
  loanId?: string;
}

/** Somebody treated me. Costs me nothing, but still counts as a visit. */
export interface TreatReceived {
  id: string;
  date: string;
  giver: PersonId;
  subcategoryId: string;
  /** null means "I don't know", which is different from ₹0. */
  value: number | null;
}

export interface Refund {
  id: string;
  billId: string;
  date: string;
  amount: number;
  receivedBy: PersonId;
  /** Required when I received the money. */
  accountId?: string;
  /** Whose share goes down, and by how much. Adds up to `amount`. */
  shareReductions: PersonAmount[];
  /** Set when the refund is for one line of a bill with several categories. */
  lineId?: string;
}

export type AllocationTarget =
  | { kind: 'bill'; billId: string }
  /** Pays back credit left over from an earlier settlement. */
  | { kind: 'credit'; settlementId: string };

export interface Allocation {
  target: AllocationTarget;
  amount: number;
}

/**
 * A repayment between me and one person. Whatever is not allocated is credit
 * that the receiver still owes back.
 */
export interface Settlement {
  id: string;
  date: string;
  person: PersonId;
  direction: 'received' | 'paid';
  amount: number;
  accountId: string;
  allocations: Allocation[];
}

/** Cancels chosen debts in opposite directions. No cash moves. */
export interface Offset {
  id: string;
  date: string;
  person: PersonId;
  theyOweMe: { billId: string; amount: number }[];
  iOweThem: { billId: string; amount: number }[];
}

/** I gave up on a debt, so it becomes my own spending in the bill's month. */
export interface Forgiveness {
  id: string;
  date: string;
  billId: string;
  person: PersonId;
  amount: number;
}

export interface MoneyIn {
  id: string;
  date: string;
  subcategoryId: string;
  amount: number;
  accountId: string;
}

export interface Transfer {
  id: string;
  date: string;
  amount: number;
  fromAccountId: string;
  toAccountId: string;
}

/**
 * in_place: earmarked where it is, no cash moves.
 * across:   moved between my own accounts.
 * external: really left (add) or came back to (withdraw) my accounts.
 */
export type SavingsMove = {
  id: string;
  date: string;
  direction: 'add' | 'withdraw';
  subcategoryId: string;
  amount: number;
  accountId: string;
} & ({ how: 'in_place' | 'external' } | { how: 'across'; toAccountId: string });

export interface Loan {
  id: string;
  name: string;
  /** What the thing cost. For reference only; never counted as spending. */
  referenceValue?: number;
  totalInstallments?: number;
  /** Paid before using this app. Counts for progress, not for spending. */
  installmentsPaidBefore: number;
}

export interface Ledger {
  bills: Bill[];
  treats: TreatReceived[];
  refunds: Refund[];
  settlements: Settlement[];
  offsets: Offset[];
  forgiven: Forgiveness[];
  moneyIn: MoneyIn[];
  transfers: Transfer[];
  savings: SavingsMove[];
  loans: Loan[];
}

export function emptyLedger(): Ledger {
  return {
    bills: [],
    treats: [],
    refunds: [],
    settlements: [],
    offsets: [],
    forgiven: [],
    moneyIn: [],
    transfers: [],
    savings: [],
    loans: [],
  };
}

/** A broken money rule. `code` is for the program, `message` is for people. */
export class MoneyError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'MoneyError';
    this.code = code;
  }
}
