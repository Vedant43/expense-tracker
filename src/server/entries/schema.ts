import { z } from 'zod';
import type { Entry } from '../../shared/api.ts';
import { ME } from '../../money/index.ts';
import { RequestError } from '../errors.ts';
import { checkSplit } from './checkSplit.ts';

const MAX_AMOUNT = 1_000_000_000_000;
const MAX_PEOPLE = 50;
/** Device clocks are never perfectly in step with the server. */
const CLOCK_TOLERANCE_MINUTES = 5;

const text = (maxLength: number) =>
  z.string().trim().max(maxLength, `Keep this to ${maxLength} characters or fewer.`);
const choice = (message: string) => z.uuid({ error: message });

function isRealTime(value: string): boolean {
  const parsed = new Date(`${value}Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

const baseFields = {
  id: z.uuid(),
  version: z.int().min(0),
  happenedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/, 'Enter a valid date and time.')
    .refine(isRealTime, 'Enter a valid date and time.'),
  amount: z
    .int('Enter whole rupees.')
    .min(1, 'Enter an amount of at least ₹1.')
    .max(MAX_AMOUNT, 'This amount is too large.'),
  description: text(200),
};

const accountId = choice('Choose an account.');
const rupees = z.int('Enter whole rupees.').min(0, 'An amount cannot be negative.').max(MAX_AMOUNT);

const splitPartSchema = z.strictObject({
  person: z.union([z.literal(ME), z.uuid()]),
  share: rupees,
  paid: rupees,
});

const expenseSchema = z.strictObject({
  ...baseFields,
  type: z.literal('expense'),
  accountId: accountId.nullable(),
  subcategoryId: choice('Choose a category and subcategory.'),
  place: text(200),
  notes: text(2000),
  // In a fixed order, so the same people always count as the same entry.
  companions: z
    .array(z.uuid())
    .max(MAX_PEOPLE)
    .transform((ids) => [...new Set(ids)].sort()),
  split: z.array(splitPartSchema).min(2, 'Choose who was there.').max(MAX_PEOPLE).nullable(),
});

const treatSchema = z.strictObject({
  ...baseFields,
  type: z.literal('treat'),
  amount: baseFields.amount.nullable(),
  giverId: choice('Choose who treated you.'),
  subcategoryId: choice('Choose a category and subcategory.'),
  place: text(200),
  notes: text(2000),
});

const moneyInSchema = z.strictObject({
  ...baseFields,
  type: z.literal('money_in'),
  accountId,
  subcategoryId: choice('Choose a category and subcategory.'),
  receivedFrom: text(200),
  notes: text(2000),
});

const transferSchema = z.strictObject({
  ...baseFields,
  type: z.literal('transfer'),
  accountId,
  toAccountId: choice('Choose the account it goes to.'),
});

const entrySchema = z.discriminatedUnion('type', [
  expenseSchema,
  treatSchema,
  moneyInSchema,
  transferSchema,
]);

/** Checks an entry sent by a device. `localNow` is the user's own clock time. */
export function parseEntry(input: unknown, localNow: string): Entry {
  const result = entrySchema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0]!;
    throw new RequestError(400, 'INVALID', issue.message, String(issue.path[0] ?? ''));
  }

  const entry = result.data;
  if (entry.happenedAt > addMinutes(localNow, CLOCK_TOLERANCE_MINUTES)) {
    const message = 'The date cannot be in the future.';
    throw new RequestError(400, 'FUTURE_DATE', message, 'happenedAt');
  }
  if (entry.type === 'transfer' && entry.accountId === entry.toAccountId) {
    const message = 'Choose two different accounts.';
    throw new RequestError(400, 'SAME_ACCOUNT', message, 'toAccountId');
  }
  if (entry.type === 'expense') checkSplit(entry);
  return entry;
}

function addMinutes(localTime: string, minutes: number): string {
  const time = new Date(`${localTime}Z`).getTime() + minutes * 60_000;
  return new Date(time).toISOString().slice(0, 19);
}
