import { sum } from '../split.ts';
import type { PersonAmount } from '../types.ts';

export interface Problem {
  code: string;
  /** The record the problem is on. */
  id: string;
  message: string;
}

export const formatRupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

function isRealDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date);
}

/** Collects problems, and holds the checks that several kinds of record share. */
export class ProblemCollector {
  readonly problems: Problem[] = [];

  add(code: string, id: string, message: string): void {
    this.problems.push({ code, id, message });
  }

  hasProblem(id: string): boolean {
    return this.problems.some((problem) => problem.id === id);
  }

  checkPositiveAmount(id: string, amount: number): void {
    if (!this.checkWholeRupees(id, amount)) return;
    if (amount < 1) this.add('AMOUNT_TOO_SMALL', id, 'Enter an amount of at least ₹1.');
  }

  checkAmountOrZero(id: string, amount: number): void {
    if (!this.checkWholeRupees(id, amount)) return;
    if (amount < 0) this.add('AMOUNT_TOO_SMALL', id, 'An amount cannot be negative.');
  }

  checkCount(id: string, count: number, minimum: number): void {
    if (!Number.isSafeInteger(count) || count < minimum) {
      this.add('BAD_COUNT', id, `Enter a whole number of installments, ${minimum} or more.`);
    }
  }

  checkDate(id: string, date: string, today: string): void {
    if (!isRealDate(date)) this.add('BAD_DATE', id, 'Enter a valid date.');
    else if (date > today) this.add('FUTURE_DATE', id, 'The date cannot be in the future.');
  }

  checkAddsUp(id: string, label: string, rows: { amount: number }[], total: number): void {
    const actual = sum(rows.map((row) => row.amount));
    if (actual === total) return;
    this.add(
      'DOES_NOT_ADD_UP',
      id,
      `${label} add up to ${formatRupees(actual)}, but the total is ${formatRupees(total)}.`,
    );
  }

  checkUniquePeople(id: string, rows: PersonAmount[]): void {
    const people = new Set(rows.map((row) => row.person));
    if (people.size !== rows.length) {
      this.add('DUPLICATE_PERSON', id, 'Each person can appear only once.');
    }
  }

  checkAccount(id: string, accountId: string | undefined): void {
    if (!accountId) {
      this.add('ACCOUNT_REQUIRED', id, 'Choose the account your money moved through.');
    }
  }

  checkNoAccount(id: string, accountId: string | undefined): void {
    if (accountId) {
      this.add('ACCOUNT_NOT_ALLOWED', id, 'An account applies only when your own money moved.');
    }
  }

  private checkWholeRupees(id: string, amount: number): boolean {
    if (Number.isSafeInteger(amount)) return true;
    this.add('NOT_WHOLE_RUPEES', id, 'Enter a whole number of rupees.');
    return false;
  }
}
